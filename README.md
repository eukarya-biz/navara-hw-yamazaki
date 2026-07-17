# 日本の名山巡り 3Dツアー — A 3D Flight over the Peaks of Japan

[Navara](https://navara-docs.netlify.app/ja/)（Rust + WebAssembly + Three.js 製の3D地図エンジン）を使って、日本を代表する名山8座を空から巡るインタラクティブな3Dマップコンテンツです。実地形メッシュと衛星画像で描かれたフォトリアルな地球儀の上を、カメラが各山頂へ滑らかに飛行します。

> Navara マップコンテンツ課題（プロダクトグループ スキルアップ）の提出作品

## 特徴

- **フォトリアルな3D地球儀** — Re:Earth Terrain（quantized-mesh 地形）＋ EOX Sentinel-2 衛星画像 ＋ 物理ベースの空・太陽・大気
- **名山8座のシネマティックツアー** — 富士山・槍ヶ岳・剱岳・立山・白山・旭岳（大雪山）・阿蘇山・開聞岳を `flyTo` で巡回
- **山頂の3Dビーコンマーカー** — 各山頂に自己発光（emissive）の球体メッシュを配置
- **時刻の切り替え** — 朝・昼・夕で太陽位置＝光の当たり方が変化（`atmosphere.date`）
- **天気の切り替え** — 快晴・曇り・雨・雪。Navaraのボリュメトリック雲＋露出補正に、前面canvasの降水オーバーレイ（雨脚・雪）を重ねて「降りしきる」表現
- **環境コントロール（スライダー）** — 雲量・雨足・雪を無段階で調整
- **英語／日本語の切替** — 英語をデフォルトに、ワンタップで日英を切替
- **シーニックビュー** — 3秒間 無操作で UI・ラベルが自動的にフェードアウトし、純粋な絶景表示に
- **地図の自由操作** — ドラッグで回転・パン、ホイールでズーム。ツアーの合間に自分で視点を動かせる
- **3D座標に追従する山名ラベル** — `OverlayPlugin` で山名・標高をDOMラベルとして表示
- **インタラクティブUI** — 山リストから任意の頂へジャンプ、自動ツアーの再生／停止、現在地の解説カード

## 使用している Navara の機能

| 機能 | 使用箇所 |
|---|---|
| 宣言的 Source / Layer API | `quantized-mesh` 地形、`raster-tile` 衛星画像レイヤー |
| `DefaultPlugin.addDefaultPhotorealScene()` | 空・太陽・大気・トーンマッピング・AA |
| Mesh Descriptor（`SphereMeshDesc`） | 山頂の自己発光ビーコン。`geodeticToVector3` でECEF配置 |
| Effect（`CloudsEffectDesc`） | 天気の雲表現。降水（雨・雪）は前面canvasオーバーレイで描画 |
| `view.attribution` | データクレジット表示 |
| `OverlayPlugin` | 山名ラベルのワールド→スクリーン投影 |
| カメラ制御 `setCamera` / `flyTo` | ツアーの飛行演出・即時配置 |
| `atmosphere.date` | 太陽位置の切り替え（朝・昼・夕） |
| `shadow: false` / `pixelRatio` 上限 | パフォーマンス最適化（軽快な動作） |

## セットアップと実行

前提: **Node.js 18+** と **pnpm 10**（`corepack` 経由で自動的に使われます）

```bash
# 依存関係のインストール
pnpm install

# 開発サーバーの起動
pnpm dev
# → http://localhost:8080/ を開く

# 本番ビルド
pnpm build
# → dist/ に出力（GitHub Pages で公開）
```

> **補足:** 本テンプレートは Navara の各パッケージ（`@navara/*`）をローカルの `externals/*.tgz` から `overrides` で解決します。pnpm 11 は `package.json` の `pnpm.overrides` を読まないため、`packageManager` フィールドで **pnpm 10** に固定しています。`corepack` が有効であれば自動で正しいバージョンが使われます。

## GitHub Pages へのデプロイ

`eukarya-biz.github.io/navara-hw-yamazaki/` で配信するための設定を `vite.config.ts` に入れています。

- **base**: 本番ビルド時のみ `"/navara-hw-yamazaki/"` を設定（ローカル開発は `"/"`）。
- **ランタイムアセットのコピー**: Navara は大気（atmosphere）・雲（cloud）等のアセットを `new URL("assets/...", import.meta.url)` で読み込みますが、`vite build` はこれらを自動出力しません。`vite.config.ts` のプラグインで `node_modules/@navara/three/dist/assets/` を `dist/assets/assets/` にコピーしています（これが無いと本番で `THREE.EXRLoader` エラーになります）。
- **自動デプロイ**: `.github/workflows/deploy.yml` が main への push で `pnpm build` → GitHub Pages へデプロイします。**GitHub Pages の Source を「GitHub Actions」に設定**する必要があります（eukarya-biz では情シス／Josys に依頼）。

## URL パラメータ

| パラメータ | 説明 |
|---|---|
| `?autostart=0` | 起動時の自動フライトを無効化（スクリーンショット取得などに使用） |

## プロジェクト構成

```
src/
  main.ts      … ビュー初期化・ベースシーン・ラベル・UI・ツアー制御
  peaks.ts     … 名山8座のデータ（座標・標高・カメラアングル・解説）
  style.css    … UI・ラベルのスタイル
index.html     … UI コンテナと DOM 構造
```

## データ出典 / クレジット

- 地形: © [Re:Earth Terrain](https://terrain.reearth.land/)
- 衛星画像: [Sentinel-2 cloudless 2020](https://s2maps.eu) by [EOX IT Services GmbH](https://eox.at)（contains modified Copernicus Sentinel data 2020）
- 地図エンジン: [Navara](https://navara-docs.netlify.app/) by Eukarya

## ライセンス

テンプレート由来のコードは Apache-2.0 / MIT のデュアルライセンスです（`LICENSE_APACHE` / `LICENSE_MIT`）。
