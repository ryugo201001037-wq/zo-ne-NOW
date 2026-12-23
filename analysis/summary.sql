-- ゾーンNOW 分析用のまとめ（読むだけ。データは変えない）
-- 使い方：Supabase の「SQL Editor」に全部貼り付けて Run → 出てきた1マスの中身をコピーして Claude に渡す
-- 名前・コメント・ご意見の本文は出さない。利用者は、アプリの設定画面の「アカウント番号」と同じ先頭8文字だけで表す
-- 日付はすべて日本時間
with
-- 運営者やテスト用のアカウントは、番号（先頭8文字）をここに足すと集計から外れる。例：array['1a2b3c4d', '5e6f7a8b']
settings as (select array[]::text[] as excluded, (now() at time zone 'Asia/Tokyo')::date as today),
users as (
  select p.id, p.grade, (p.created_at at time zone 'Asia/Tokyo')::date as joined
  from public.profiles p, settings s
  where left(p.id::text, 8) <> all (s.excluded)
),
sessions as (
  select l.*, (l.started_at at time zone 'Asia/Tokyo') as started_jst
  from public.usage_logs l join users u on u.id = l.user_id
),
studies as (select l.* from public.study_logs l join users u on u.id = l.user_id),
-- 使った日＝アプリを開いた記録がある日
active as (select distinct user_id, started_jst::date as day from sessions),
per_user as (
  select u.*,
    (select count(*) from active a where a.user_id = u.id) as active_days,
    (select max(day) from active a where a.user_id = u.id) as last_day,
    (select coalesce(sum(videos_watched), 0) from sessions s where s.user_id = u.id) as videos,
    (select count(*) from studies t where t.user_id = u.id) as study_count,
    (select coalesce(sum(seconds), 0) / 60 from studies t where t.user_id = u.id) as study_minutes,
    exists (select from active a where a.user_id = u.id and a.day = u.joined + 1) as back_next_day,
    exists (select from active a where a.user_id = u.id and a.day between u.joined + 1 and u.joined + 7) as back_in_week
  from users u
),
days as (
  select d::date as day from settings s, generate_series(s.today - 59, s.today, interval '1 day') d
),
-- 「20:15 タイマー開始（数学）」→「タイマー開始」。かっこの中・「：」の後ろ・数字は落として種類だけにする
events as (
  select s.user_id, btrim(regexp_replace(regexp_replace(e, '^\d\d:\d\d ', ''), '(（|：|[0-9]).*$', '')) as event
  from sessions s, regexp_split_to_table(s.narrative, ' → ') e
  where e ~ '^\d\d:\d\d '
)
select jsonb_pretty(jsonb_build_object(
  '集計日', (select today from settings),
  '全体', (select jsonb_build_object(
      '登録者', count(*),
      '直近7日に使った人', count(*) filter (where last_day > (select today from settings) - 7),
      '直近30日に使った人', count(*) filter (where last_day > (select today from settings) - 30)
    ) from per_user),
  '登録後の流れ_人数', (select jsonb_build_object(
      '1_登録', count(*),
      '2_使った記録がある', count(*) filter (where active_days > 0),
      '3_動画を1本以上見た', count(*) filter (where videos > 0),
      '4_勉強を1回以上記録', count(*) filter (where study_count > 0),
      '5_勉強を3回以上記録', count(*) filter (where study_count >= 3)
    ) from per_user),
  -- 登録したばかりで、まだ結果が出ていない人は「対象」に入れない
  '戻ってきた人', (select jsonb_build_object(
      '翌日_対象', count(*) filter (where joined + 1 < today),
      '翌日_戻った', count(*) filter (where joined + 1 < today and back_next_day),
      '7日以内_対象', count(*) filter (where joined + 7 < today),
      '7日以内_戻った', count(*) filter (where joined + 7 < today and back_in_week)
    ) from per_user, settings),
  '日別_直近60日', (select jsonb_agg(jsonb_build_object(
      '日', d.day,
      '登録', (select count(*) from users u where u.joined = d.day),
      '使った人', (select count(*) from active a where a.day = d.day),
      '動画', (select coalesce(sum(videos_watched), 0) from sessions s where s.started_jst::date = d.day),
      '勉強した人', (select count(distinct user_id) from studies t where t.date = d.day),
      '勉強_分', (select coalesce(sum(seconds), 0) / 60 from studies t where t.date = d.day)
    ) order by d.day) from days d),
  '学年別', (select jsonb_agg(to_jsonb(g)) from (
      select grade as "学年", count(*) as "登録", count(*) filter (where study_count > 0) as "勉強を記録", sum(study_minutes) as "勉強_分"
      from per_user group by grade order by count(*) desc) g),
  '教科別', (select jsonb_agg(to_jsonb(g)) from (
      select subject as "教科", source as "方法", count(*) as "回数", count(distinct user_id) as "人数", sum(seconds) / 60 as "分"
      from studies group by subject, source order by sum(seconds) desc) g),
  '時間帯別_開いた回数', (select jsonb_object_agg(h, n) from (
      select to_char(started_jst, 'HH24') as h, count(*) as n from sessions group by 1) g),
  '端末とバージョン別', (select jsonb_agg(to_jsonb(g)) from (
      select platform as "端末", app_version as "版", count(*) as "開いた回数", count(distinct user_id) as "人数"
      from sessions group by platform, app_version order by count(*) desc) g),
  '機能別', (select jsonb_agg(to_jsonb(g)) from (
      select event as "操作", count(*) as "回数", count(distinct user_id) as "人数"
      from events where event <> '' group by event order by count(distinct user_id) desc, count(*) desc limit 80) g),
  '投稿_反応の多い順30件', (select jsonb_agg(to_jsonb(g)) from (
      select p.title as "タイトル", p.media_type as "形式", p.subject as "教科", p.duration as "秒",
        (p.created_at at time zone 'Asia/Tokyo')::date as "投稿日",
        (select count(*) from public.likes x where x.post_id = p.id) as "いいね",
        (select count(*) from public.saves x where x.post_id = p.id) as "保存",
        (select count(*) from public.comments x where x.post_id = p.id) as "コメント"
      from public.posts p order by "保存" desc, "いいね" desc, p.created_at desc limit 30) g),
  '投稿_合計', (select jsonb_build_object('本数', count(*), '投稿した人', count(distinct user_id)) from public.posts),
  'よく使う人_上位20人', (select jsonb_agg(to_jsonb(g)) from (
      select left(id::text, 8) as "番号", joined as "登録日", last_day as "最後に使った日", active_days as "使った日数",
        videos as "動画", study_count as "勉強_回", study_minutes as "勉強_分"
      from per_user order by active_days desc, study_minutes desc limit 20) g)
)) as "分析用まとめ";
