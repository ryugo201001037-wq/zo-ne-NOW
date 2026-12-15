# Androidアプリ（Google Play）の出し方

## 1. 試す用のAPKを作る（今すぐできる）
1. GitHub の「Actions」→「Androidアプリを作る」→「Run workflow」（ブランチは main）
2. 終わったら、実行結果の下の「Artifacts」から `zonenow-debug-apk` をダウンロード
3. 中の `app-debug.apk` をAndroidスマホに送って開く（「提供元不明のアプリ」を許可する）

## 2. Google Play 用の署名鍵（アップロード鍵）
- Google Play では「Play アプリ署名」を使う。手元の鍵は**アップロード用**なので、なくしても Play Console から作り直しを申請できる
- 鍵（.jks）とパスワードは、GitHub の Secrets にだけ入れる。リポジトリ・チャット・スクショには出さない

| Secret の名前 | 中身 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 鍵ファイル（.jks）を base64 にした文字列 |
| `ANDROID_KEYSTORE_PASSWORD` | 鍵ストアのパスワード |
| `ANDROID_KEY_ALIAS` | 鍵の名前（例：`upload`） |
| `ANDROID_KEY_PASSWORD` | 鍵のパスワード |

Secrets を入れて「Androidアプリを作る」を動かすと、`zonenow-release-aab`（Google Play にアップロードするファイル）もできる。

## 3. Google Play Console でやること
1. デベロッパー登録（25ドル・本人確認）
2. アプリを作成（アプリ名「ゾーンNOW」・無料）
3. ストアの掲載情報：説明文・アイコン（512×512）・フィーチャーグラフィック（1024×500）・スクショ（`store/screenshots/` を流用できる）
4. アプリのコンテンツ：プライバシーポリシー（https://ryugo201001037-wq.github.io/zo-ne-NOW/app/privacy.html ）・データセーフティ・対象年齢・広告なし
5. **クローズドテスト**：テスター12人以上が14日間続けて参加（個人のデベロッパーアカウントは、これを終えないと本番に出せない）
6. 本番公開を申請

## バージョンの番号
- 表示されるバージョン（versionName）は `index.html` の `APP_VERSION`
- versionCode はワークフローの実行回数（毎回増えるので、アップロードのたびに重ならない）
