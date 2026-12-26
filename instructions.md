# 設計書：corridor-compass（客室廊下の現在地・部屋・出口案内）

## 1. 概要

| 項目 | 内容 |
|---|---|
| リポジトリ名 | `corridor-compass` |
| 対象エディション | デモ版（アイデアの視覚化） |
| プラットフォーム | ウェブ（宿泊客が自分のスマートフォンのブラウザで開く） |
| 公開形態 | OSS（MITライセンス） |
| 対象施設の例 | 長く均質な一直線の客室廊下を持つホテル |
| 参照日 | 2026-12-25 |

### 1.1 プラットフォームの選定理由

成果物を直接使うのは宿泊客とホテルの係員であり、ターゲットは人間である。案内の内容は「いまどの区画に立っているか」「どの部屋を探しているか」によって変わるため、入力に応じて出力が変わらない電子書籍・動画は選べない。宿泊客にアプリの導入を求めると使われないため、スマホアプリではなく、区画ごとの案内札に付けた二次元コードから開くウェブとする。発光する案内装置などのハードウェア連携は、歴史的な内装に機器を足すことになり課題の前提（意匠を崩さない）と合わないため付与しない。

### 1.2 公開形態の選定理由

本サービスの提供価値は位置と方向の手がかりを補うことであり、セキュリティそのものではない。よってOSSとする。施設ごとの平面データはリポジトリに含めず、導入先のデータベースに置く。

## 2. 解決する課題

客室廊下は、同じ形の開口枠・照明・絨毯が一直線に繰り返され、現在地・自分の部屋・出口の方向を見分ける手がかりがほとんどない。客室番号は金地に金色寄りの文字で、廊下の奥からは読めない。写真の範囲には番号範囲の案内板・方向の矢印・誘導灯が見当たらない。

本サービスは、次の3つの対策の方向をソフトウェアで実現する。

1. 区画ごとに、区画名・番号範囲・方向を示す小さな案内札（二次元コード付き）を開口枠に付け、読み取ると現在地を示す
2. 探している部屋への進み方を、読み取った案内札の向きを基準に「右へ3区画、左側」のように示す
3. 係員が、各区画から誘導灯が見えるかを点検・記録し、見えにくい区画を一覧にする

## 3. 用語

| 用語 | 定義 |
|---|---|
| 区画（Bay） | 開口枠（天井の段差）で区切られた廊下の一区間。案内の最小単位 |
| 案内札（Marker） | 区画ごとに開口枠付近の壁に付ける小さな札。区画名・番号範囲・二次元コードを載せる |
| 札の正面方向 | 札を読む人が札に向かって立ったときの向き。左右の案内はこの向きを基準にする |
| 節点（Node） | 平面図上の点。区画の中心、曲がり角、エレベーターホール、階段・非常口を表す |
| 辺（Edge） | 2つの節点をつなぐ廊下の区間。長さ（m）と方位を持つ |
| 出口（Exit） | 避難に使う階段・非常口。係員が使用可否を設定する |
| 誘導灯点検 | 係員が各区画に立ち、誘導灯が見えるかを記録する作業 |

## 4. 利用者と利用場面

| 利用者 | 場面 |
|---|---|
| 宿泊客 | 廊下で自分の部屋が分からないとき、近くの案内札を読み取る |
| 宿泊客 | 部屋を出て、エレベーターや出口の方向を知りたいとき |
| 係員 | 平面データと案内札を登録・更新する |
| 係員 | 出口の使用可否を切り替える（工事・閉鎖時） |
| 係員 | 誘導灯点検を行い、見えにくい区画を把握する |

## 5. 機能要件

### 5.1 宿泊客向け

| ID | 機能 | 内容 |
|---|---|---|
| G-01 | 現在地表示 | 案内札を読み取ると、階・区画名・この区画の部屋番号範囲を、ページ最上部に大きく表示する |
| G-02 | 部屋への案内 | 部屋番号を入力すると、札の正面方向を基準に、進む向き（左・右・正面）・通過する区画数・おおよその距離・部屋が左右どちら側かを表示する |
| G-03 | 別の階の部屋 | 入力した部屋が別の階にある場合、その階を示し、エレベーターホールへの進み方を表示する |
| G-04 | エレベーターへの案内 | エレベーターホールへの進み方を表示する |
| G-05 | 出口の案内 | 使用可能な最寄りの出口への進み方を、常にページ内に表示する。あわせて「誘導灯と係員の指示に従うこと」を必ず表示する |
| G-06 | 目印の表示 | 進み方の途中にある目印（区画名、額装の絵、花のテーブル等、係員が登録したもの）を順に表示する |
| G-07 | 入力の訂正 | 部屋番号が見つからない場合は「見つからない」と表示して止まる。近い番号を推測して案内しない |

### 5.2 係員向け

| ID | 機能 | 内容 |
|---|---|---|
| S-01 | 平面データ登録 | 階・節点・辺・部屋・目印を登録・更新する |
| S-02 | 案内札登録 | 区画ごとに案内札を発行し、設置した節点と札の正面方向を登録する。印刷用の札データ（区画名・番号範囲・二次元コード）を出力する |
| S-03 | 出口の使用可否 | 出口ごとに「使用可／使用不可」を切り替える。切り替えた日時を記録する |
| S-04 | 誘導灯点検 | 区画ごとに「誘導灯が見える／一部見える／見えない」と、点検条件（通常照明・減光）を記録する |
| S-05 | 点検結果の一覧 | 最新の点検で「見えない」「一部見える」となった区画と、点検していない区画を一覧にする |
| S-06 | 整合性検査 | 平面データの不備（孤立した節点、どの出口にも到達できない区画、どの区画にも属さない部屋、重複した部屋番号）を検出して表示する |

## 6. ロジック（自然言語による関数定義）

Domain Core は次の関数で構成する。すべて入力から出力が一意に決まる純粋な関数とし、画面・通信・データベースに依存しない。

### 6.1 normalizeRoomNumber(入力文字列) → 部屋番号 または エラー

1. 前後の空白を取り除く。
2. 全角の数字・英字を半角に置き換える。英字は大文字にそろえる。
3. 末尾の「号室」「号」「room」「Room」と、先頭の「#」「No.」を取り除く。
4. 残りが空なら「EMPTY_INPUT」を返す。
5. 残りが英数字とハイフン以外を含む、または16文字を超えるなら「INVALID_FORMAT」を返す。
6. 先頭のゼロは取り除かない（施設が「0205」と「205」を別の部屋として扱う可能性があるため）。
7. 残りを部屋番号として返す。

### 6.2 resolveMarker(札ID, 平面データ) → 案内札 または エラー

1. 札IDが登録されていなければ「MARKER_NOT_FOUND」を返す。
2. 札が無効化されていれば「MARKER_RETIRED」を返す。
3. 札が置かれた節点が平面データに存在しなければ「MARKER_ORPHANED」を返す。
4. 案内札（節点・札の正面方向・区画名・階）を返す。

### 6.3 describeLocation(案内札, 平面データ) → 現在地

1. 札の節点が属する区画の、階・区画名・目印を取り出す。
2. その区画に面する部屋の番号を、平面データに登録された並び順で取り出し、最初と最後を番号範囲とする。部屋がなければ番号範囲は空とする。
3. 番号範囲は「左側」「右側」に分けて持つ。左右は札の正面方向を基準にする（6.6の換算を使う）。
4. 現在地を返す。

### 6.4 findRoom(部屋番号, 平面データ) → 部屋 または エラー

1. 平面データの全階から、部屋番号が完全一致する部屋を探す。前方一致・近似一致は行わない。
2. 見つからなければ「ROOM_NOT_FOUND」を返す。
3. 2件以上見つかれば「ROOM_AMBIGUOUS」を返す（整合性検査で防ぐべき状態であり、推測で選ばない）。
4. 部屋（階・面する節点・廊下のどちら側か・節点からの扉の位置）を返す。

### 6.5 shortestPath(出発節点, 到着節点の集合, 平面データ, 除外する辺) → 経路 または エラー

1. 辺の長さを重みとして、出発節点から到着節点の集合のいずれかまでの最短経路を求める（ダイクストラ法）。
2. 「除外する辺」に含まれる辺と、使用不可の出口へつながる辺は通らない。
3. 到達できなければ「NO_ROUTE」を返す。
4. 距離が等しい経路が複数あるときは、通過する節点の数が少ない方を選ぶ。それも等しければ、到着節点のIDが小さい方を選ぶ（結果を毎回同じにするため）。
5. 経路（節点の列・辺の列・合計距離）を返す。

### 6.6 relativeTurn(基準の方位, 進む方位) → 正面・右・左・後ろ

1. 方位は北を0度とし、時計回りに0以上360未満の度数で持つ。
2. 差 = (進む方位 − 基準の方位) を0以上360未満に直す。
3. 差が45未満または315以上なら「正面」、45以上135未満なら「右」、135以上225未満なら「後ろ」、225以上315未満なら「左」とする。
4. 札の前で最初の一歩を案内するときは、基準の方位を「札の正面方向」とする。ただし札を読む人は札に向かって立っているため、廊下を進む向きは常に札の左右どちらかになる。最初の一歩が「正面」「後ろ」になった場合は、平面データの誤りとして「MARKER_ORIENTATION_INVALID」を返す。

### 6.7 buildInstructions(経路, 案内札, 平面データ, 到着点の種類) → 案内文の部品の列

1. 最初の部品は「札に向かって立ち、右へ／左へ進む」とする（6.6）。
2. 経路を先頭からたどり、方位が変わらない辺の連続を1つの直進区間にまとめる。直進区間ごとに「区画をN個通過、約Xm」を作る。Xは5m単位に丸める。
3. 方位が変わる節点では、直前の進む方位を基準に「右へ曲がる／左へ曲がる」を作る（6.6）。「後ろ」になる場合は平面データの誤りとして「PATH_REVERSAL」を返す。
4. 直進区間の途中にある目印を、通過する順に「（目印）を通過」として挿入する。
5. 到着点が部屋の場合、最後の部品は「部屋は進行方向の右側／左側、（区画名）の区画」とする。部屋の扉が辺の途中にある場合は、最後の節点から扉までの区画数を加える。
6. 到着点がエレベーターホール・出口の場合、最後の部品はその名前とする。
7. 案内文の部品は文字列ではなく「種類・値」の組で返す。表示の文言は画面側の設定ファイルで組み立てる（言語の追加を妨げないため）。

### 6.8 guideToRoom(札ID, 入力文字列, 平面データ) → 部屋への案内 または エラー

1. normalizeRoomNumber → resolveMarker → findRoom の順に呼び、エラーがあればそのエラーを返して止まる。
2. 部屋が札と同じ階にあれば、札の節点から部屋の節点までを shortestPath で求め、buildInstructions で案内を作る。
3. 部屋が別の階にあれば、札の節点から同じ階のエレベーターホールの節点の集合までを shortestPath で求め、案内の最後に「（階）へ移動」を加える。エレベーターホールが登録されていなければ「NO_ELEVATOR_HALL」を返す。
4. 部屋の節点が札の節点と同じなら「この区画の右側／左側」だけを返す。
5. 部屋への案内を返す。

### 6.9 guideToExit(札ID, 平面データ) → 出口への案内 または 案内なし

1. resolveMarker を呼ぶ。
2. 同じ階の使用可能な出口の節点の集合までを shortestPath で求める。
3. 使用可能な出口が1つもない、または到達できない場合は、経路を作らず「EXIT_UNAVAILABLE」を返す。画面は「誘導灯と係員の指示に従ってください」だけを表示する（誤った方向へ誘導しないため）。
4. 出口への案内を返す。案内には、出口の使用可否を最後に切り替えた日時を含める。

### 6.10 summarizeInspections(区画の一覧, 点検記録の一覧, 基準日時) → 点検の一覧

1. 区画ごとに、基準日時以前の最新の点検記録を、点検条件（通常照明・減光）ごとに取り出す。
2. どちらかの条件で記録がない区画は「未点検」とする。
3. どちらかの条件で「見えない」の区画は「要対策」とする。
4. どちらかの条件で「一部見える」の区画は「要確認」とする。
5. それ以外を「問題なし」とする。
6. 「要対策」「要確認」「未点検」「問題なし」の順に、同じ分類の中は階・区画の並び順で並べて返す。

### 6.11 validateFloorPlan(平面データ) → 不備の一覧

1. 辺でどこにもつながっていない節点を「孤立した節点」とする。
2. 区画の節点のうち、除外なしで shortestPath を求めてもどの出口にも到達できないものを「出口に到達できない区画」とする。
3. どの節点にも面していない部屋を「区画に属さない部屋」とする。
4. 同じ部屋番号が2件以上ある場合は「重複した部屋番号」とする。
5. 有効な案内札のうち、6.6 の手順4で「MARKER_ORIENTATION_INVALID」となるものを「向きの誤った札」とする。
6. 辺の方位が、つながる2節点の座標から求めた方位と45度以上ずれるものを「方位の誤った辺」とする。
7. 不備の一覧を返す。不備が1件でもある階は、宿泊客向けの案内を止め、「この階の案内は準備中です」と表示する。

## 7. 非機能要件

| 区分 | 要件 |
|---|---|
| 読みやすさ | 文字と背景のコントラスト比は4.5:1以上。現在地と最初の一歩は、画面幅の3分の1以上の高さで表示する |
| 片手操作 | 部屋番号の入力欄と案内の表示を1画面に収め、数字キーボードを既定で開く |
| 表示速度 | 案内札を読み取ってから現在地が表示されるまで、通信1往復で完結させる |
| 通信の途絶 | 出口への案内（G-05）は、現在地のページを読み込んだ時点で本文に含める。後から通信しないと表示されない作りにしない |
| 画面の言語 | ウェブアプリのため画面は英語のみとする。文言は設定ファイルに分け、言語パックの追加を妨げない |
| 個人情報 | 宿泊客の部屋番号はサーバーに保存しない。案内の計算は、部屋番号をリクエストの本文で受け取り、応答後に破棄する。ログに部屋番号を出力しない |
| 案内札 | 札の二次元コードには、その札の案内ページのURL（`https://<ホスト>/m/<札ID>`）だけを含める。普通のスマホカメラで読めばページが開く。札IDは推測しにくい乱数とし、階や部屋番号を含めない。URLに他の情報（クエリ・フラグメント・階・部屋番号）を入れない |
| 法令上の表示との関係 | 本サービスは消防法令上の誘導灯・避難経路図を置き換えない。出口の案内には常に「誘導灯と係員の指示に従うこと」を併記する |
| 例外処理 | エラーはすべてエラーコードで返し、画面は設定ファイルの文言で表示する。別の経路・別の部屋への切り替え（フォールバック）はしない |
| 追跡 | 各リクエストに追跡IDを付け、Domain Core の各関数の入口と出口で、追跡ID・関数名・結果の種類をログに残す（部屋番号は残さない） |

## 8. 設計原則

1. 左右は必ず「札に向かって立つ人」を基準にする。方位（東西南北）で案内しない。宿泊客は廊下の中で方位を知らない。
2. 部屋番号は完全一致でだけ探す。近い番号を推測して案内すると、誤った部屋の前まで連れていく。
3. 平面データに不備がある階は、案内を出さずに止める。誤った案内は案内しないことより悪い。
4. 出口が1つも使えないときは経路を作らない。閉鎖中の出口へ誘導しない。
5. 案内文は「種類・値」の部品で返し、文言は画面側で組み立てる。言語や言い回しの変更が Domain Core に及ばない。
6. 距離は5m単位に丸め、区画数を主に示す。区画は開口枠という目に見える単位なので、数えながら進める。
7. 出口への案内はページ本文に最初から含める。非常時に追加の通信を待たせない。
8. 札の二次元コードには案内ページのURL（札IDを含む）だけを入れる。札を見ただけで階の構造を推測させない。

## 9. アーキテクチャ

### 9.1 内部構造

```text
Domain Core ─── Human Interface
                  宿泊客向け画面（スマホのブラウザ）
                  係員向け画面
（Machine・Developer・Agent の各インターフェースは本エディションでは実装しない）
```

Domain Core（6章の関数）は TypeScript の純粋なモジュールとし、Hono・D1・画面に依存しない。Workers のハンドラは、D1から平面データを読み、Domain Core を呼び、結果を画面の文言に組み立てるだけの薄いアダプタとする。

### 9.2 技術構成

デモ版のため、Cloudflare の簡略構成（Workers Static Assets＋D1）だけで完結させる。外部API・APIキーを使わない。

| 役割 | 採用 |
|---|---|
| 画面とAPI | Workers（TypeScript、strict）＋Hono。静的ファイルは Workers Static Assets |
| データ | D1（毎日 JST 03:00 に全消去） |
| 定期実行 | Cron Triggers（毎日 UTC 18:00 = JST 03:00 にリセット） |
| Bot対策 | ハニーポット（状態を変える全フォームに、人には見えない入力欄を置き、値が入っていたら拒否する） |
| AI | 使わない。課題に分類・振り分け判定は含まれないため、Jev も使わない |
| アイコン | Font Awesome（同梱。外部配信は使わない） |
| 型チェック | CI で `tsc --noEmit` を必須とする |

二次元コードの画像は、Workers 内で案内ページのURLから生成する（外部の生成サービスを使わない）。

### 9.3 リポジトリ構成

```text
corridor-compass/
├─ LICENSE                 MIT
├─ README.md
├─ src/
│  ├─ core/                Domain Core（6章の関数。外部依存なし）
│  ├─ worker/              Hono のルーティングとD1アクセス（アダプタ）
│  ├─ web/                 画面のテンプレートと静的ファイル
│  └─ i18n/en.json         画面の文言
├─ migrations/             D1のスキーマ
├─ test/                   Domain Core の単体テストと画面のテスト
└─ SPEC/                   本設計書と図
```

## 10. 画面とAPI

### 10.1 画面（英語のみ）

| 画面 | URL | 内容 |
|---|---|---|
| Demo Home | `/` | 見本の廊下（長く均質な一直線の客室廊下を模した架空の廊下）の平面図。区画の案内札を押すと、その札を読み取った状態の画面を開く |
| Marker | `/m/{markerId}` | 現在地（G-01）、出口の案内（G-05）、部屋番号の入力欄（G-02） |
| Route | `/m/{markerId}/route` | 部屋・エレベーター・出口への案内（G-02〜G-06） |
| Staff: Floor | `/staff/floor` | 平面データの編集（S-01）と整合性検査（S-06） |
| Staff: Markers | `/staff/markers` | 案内札の登録と、印刷用の札の表示（S-02） |
| Staff: Exits | `/staff/exits` | 出口の使用可否（S-03） |
| Staff: Inspection | `/staff/inspection` | 誘導灯点検の記録（S-04）と一覧（S-05） |
| About | `/about` | 本サービスの目的、誘導灯の代わりにならないこと、デモのデータが毎日消えること、架空のデータであること |

### 10.2 API（画面から呼ぶ内部API）

| 名前 | メソッドとURL | 状態の変更 |
|---|---|---|
| 現在地 | `GET /api/markers/{markerId}/location` | なし |
| 部屋への案内 | `POST /api/markers/{markerId}/route/room` | なし（部屋番号を本文で受け取り、保存しない） |
| エレベーターへの案内 | `GET /api/markers/{markerId}/route/elevator` | なし |
| 出口への案内 | `GET /api/markers/{markerId}/route/exit` | なし |
| 平面データの更新 | `PUT /api/staff/floor` | あり |
| 案内札の登録・無効化 | `POST /api/staff/markers` ／ `DELETE /api/staff/markers/{markerId}` | あり |
| 出口の使用可否 | `PUT /api/staff/exits/{nodeId}` | あり |
| 点検の記録 | `POST /api/staff/inspections` | あり |
| 点検の一覧 | `GET /api/staff/inspections/summary` | なし |
| デモの終了 | `POST /api/session/end` | あり（セッションを無効化する） |

状態を変えるAPIは、SameSite に加えて CSRF トークンを必須とし、ハニーポットの欄に値があれば拒否する。

## 11. デモ版の規定

### 11.1 実装方式

1つのissueのワンショットで実装する。外部API・APIキーを使わず、Workers と D1 だけで完結させる。

### 11.2 認証を持たない体験の作り

- 利用者の認証・認可は設けない。係員向け画面も、デモでは誰でも開ける。
- 初めて訪れたときにセッションを発行し、見本の廊下（静的ファイルとして同梱した雛形）を、そのセッション専用の平面データとして D1 に複製する。
- 案内札・出口・点検記録は、すべてそのセッションの中でだけ作成・変更できる。体験者は1人で「係員」と「宿泊客」の両方を試す。
- 見本の廊下は、課題定義書の事象に合わせて次のように作る。2階、一直線の廊下に区画10個、区画ごとに左右の客室、廊下の一端にエレベーターホール、両端に出口（階段）、右側の奥に花のテーブル（目印）、突き当たりに額装の絵（目印）。部屋番号・区画名はすべて架空とする。

### 11.3 セッション・Cookie

| 項目 | 規定 |
|---|---|
| Cookie属性 | `__Host-` 接頭辞、HttpOnly、Secure、SameSite=Lax、Path=/ |
| セッションID | 暗号論的乱数で256ビット以上。サーバー側で毎回検証し、送られた値をそのまま信用しない |
| 出力の禁止 | セッションIDをURL・ログ・画面に出力しない |
| 有効期限 | 無操作30分で失効。発行から最長12時間で失効 |
| 終了 | 「End demo」でサーバー側のセッションと、そのセッションの全データを削除する |
| 毎日のリセット | JST 03:00 にセッションを含む全データを消去する。リクエスト時にも、セッションの発行時刻が直近の JST 03:00 より前なら無効として扱う |
| オーナーキー | 全テーブルに `owner_session_id` を持たせ、すべての読み書きをそのセッションの行に限る。札IDが他のセッションのものなら「MARKER_NOT_FOUND」と同じ応答にする（存在を知らせない） |
| 出力のエスケープ | 画面に出す値（区画名・目印名・部屋番号を含む）は必ずエスケープする |

### 11.4 データベース

D1 を使う。全データは JST 03:00 に消去する。見本の廊下の雛形はデータベースではなく静的ファイル（JSON）として同梱し、消去の対象にしない。

### 11.5 個人情報

特定の個人を識別できる情報（氏名・生年月日・メールアドレス・住所・電話番号）は扱わない。宿泊客が入力する部屋番号は、案内の計算にだけ使い、保存・記録しない。

### 11.6 AI機能

本課題には分類・要約・生成の処理が含まれないため、AI機能は持たない。案内はすべて 6章の決定的な計算で作る。

## 12. ER図

```mermaid
erDiagram
    SESSION ||--o{ FLOOR : "owns"
    SESSION ||--o{ MARKER : "owns"
    SESSION ||--o{ INSPECTION : "owns"
    FLOOR ||--o{ NODE : "has"
    FLOOR ||--o{ EDGE : "has"
    NODE ||--o{ ROOM : "faces"
    NODE ||--o{ LANDMARK : "near"
    NODE ||--o| MARKER : "installed at"
    NODE ||--o| EXIT_STATUS : "if exit"
    NODE ||--o{ INSPECTION : "inspected at"
    EDGE }o--|| NODE : "from"
    EDGE }o--|| NODE : "to"

    SESSION {
        text id PK "random 256bit, never output"
        text csrf_token
        int created_at
        int last_seen_at
    }
    FLOOR {
        text id PK
        text owner_session_id FK
        text label "e.g. 2F"
        int sort_order
    }
    NODE {
        text id PK
        text owner_session_id FK
        text floor_id FK
        text kind "bay | junction | elevator_hall | exit"
        text bay_name "bay only"
        real x_m
        real y_m
        int sort_order
    }
    EDGE {
        text id PK
        text owner_session_id FK
        text floor_id FK
        text from_node_id FK
        text to_node_id FK
        real length_m
        real bearing_deg "from -> to, 0 = north"
        int bays_crossed
    }
    ROOM {
        text id PK
        text owner_session_id FK
        text node_id FK
        text room_number "unique per session"
        text side "left | right of canonical corridor direction"
        int sort_order
    }
    LANDMARK {
        text id PK
        text owner_session_id FK
        text node_id FK
        text name
    }
    MARKER {
        text id PK "random, in QR code"
        text owner_session_id FK
        text node_id FK
        real facing_deg "direction a reader faces"
        int retired "0 or 1"
        int created_at
    }
    EXIT_STATUS {
        text node_id PK
        text owner_session_id FK
        int available "0 or 1"
        int changed_at
    }
    INSPECTION {
        text id PK
        text owner_session_id FK
        text node_id FK
        text lighting "normal | dimmed"
        text visibility "visible | partial | not_visible"
        int inspected_at
    }
```

ROOM の `side` は、廊下の基準方向（FLOOR ごとに節点の並び順で決まる向き）に対する左右として保存し、表示のときに札の正面方向へ換算する（6.6）。

## 13. DFD

```mermaid
flowchart LR
    Guest(["Guest (visitor)"])
    Staff(["Staff role (same visitor)"])
    Cron(["Cron Trigger JST 03:00"])

    P1["1 Resolve session"]
    P2["2 Locate and guide (Domain Core)"]
    P3["3 Edit floor, markers, exits"]
    P4["4 Record and summarize inspections"]
    P5["5 Validate floor plan"]
    P6["6 Daily reset"]

    T[("Sample corridor template (static JSON)")]
    D1[("D1: session-owned tables")]

    Guest -->|"marker id, room number"| P1
    Staff -->|"edits, inspection input"| P1
    P1 -->|"first visit: copy"| T
    T -->|"template"| P1
    P1 -->|"new session rows"| D1
    P1 -->|"valid session"| P2
    P1 -->|"valid session"| P3
    P1 -->|"valid session"| P4
    D1 -->|"floor plan of session"| P2
    P2 -->|"location, instruction parts"| Guest
    P3 -->|"updated rows"| D1
    P3 --> P5
    D1 -->|"floor plan"| P5
    P5 -->|"defects"| Staff
    P4 -->|"inspection rows"| D1
    D1 -->|"records"| P4
    P4 -->|"summary"| Staff
    Cron --> P6
    P6 -->|"delete all rows"| D1
```

部屋番号は P2 の中だけで使い、D1 へ流れない。

## 14. シーケンス図

### 14.1 案内札を読み取って部屋へ向かう

```mermaid
sequenceDiagram
    actor G as Guest
    participant B as Browser
    participant W as Worker (Hono adapter)
    participant C as Domain Core
    participant D as D1

    G->>B: Tap marker on demo floor (or scan QR)
    B->>W: GET /m/{markerId} with session cookie
    W->>D: Validate session (expiry, reset time)
    D-->>W: Session row
    W->>D: Load floor plan where owner = session
    D-->>W: Floor plan
    W->>C: resolveMarker, describeLocation, guideToExit
    C-->>W: Location, exit route parts
    W-->>B: Page with location and exit guidance in body
    G->>B: Enter room number
    B->>W: POST /api/markers/{markerId}/route/room (CSRF token, honeypot)
    W->>W: Check CSRF and honeypot
    W->>C: guideToRoom(markerId, input, floor plan)
    alt Room found
        C-->>W: Instruction parts
        W-->>B: Turn, bays, distance, side
    else Error
        C-->>W: Error code (e.g. ROOM_NOT_FOUND)
        W-->>B: Error message from i18n file
    end
    Note over W: Room number is not stored or logged
```

### 14.2 出口を閉鎖して案内が変わる

```mermaid
sequenceDiagram
    actor S as Staff role
    actor G as Guest
    participant W as Worker
    participant C as Domain Core
    participant D as D1

    S->>W: PUT /api/staff/exits/{nodeId} available=0 (CSRF token)
    W->>D: Update EXIT_STATUS where owner = session
    W->>C: validateFloorPlan
    C-->>W: Defects (none or list)
    W-->>S: Saved, with defects if any
    G->>W: GET /m/{markerId}
    W->>C: guideToExit
    alt Another exit reachable
        C-->>W: Route to the other exit
    else No exit available
        C-->>W: EXIT_UNAVAILABLE
        W-->>G: Follow exit signs and staff instructions only
    end
```

### 14.3 毎日のリセット

```mermaid
sequenceDiagram
    participant T as Cron Trigger
    participant W as Worker
    participant D as D1
    actor V as Visitor

    T->>W: Scheduled event at UTC 18:00
    W->>D: Delete all rows of all tables
    V->>W: Request with old session cookie
    W->>W: Session created before last JST 03:00
    W-->>V: Expire cookie, issue new session, copy template
```

## 15. クラス図

```mermaid
classDiagram
    class FloorPlan {
        +floors: Floor[]
        +nodes: Node[]
        +edges: Edge[]
        +rooms: Room[]
        +landmarks: Landmark[]
        +markers: Marker[]
        +exitStatuses: ExitStatus[]
    }
    class Node {
        +id: string
        +floorId: string
        +kind: NodeKind
        +bayName: string
        +x: number
        +y: number
    }
    class Edge {
        +id: string
        +from: string
        +to: string
        +lengthM: number
        +bearingDeg: number
        +baysCrossed: number
    }
    class Room {
        +roomNumber: string
        +nodeId: string
        +side: Side
    }
    class Marker {
        +id: string
        +nodeId: string
        +facingDeg: number
        +retired: boolean
    }
    class InstructionPart {
        +kind: PartKind
        +value: string
    }
    class Guidance {
        +parts: InstructionPart[]
        +totalM: number
    }
    class CoreError {
        +code: ErrorCode
    }
    class WayfindingCore {
        +normalizeRoomNumber(input) string or CoreError
        +resolveMarker(markerId, plan) Marker or CoreError
        +describeLocation(marker, plan) Location
        +findRoom(roomNumber, plan) Room or CoreError
        +shortestPath(start, goals, plan, excluded) Path or CoreError
        +relativeTurn(baseDeg, moveDeg) Turn
        +buildInstructions(path, marker, plan, goalKind) InstructionPart[] or CoreError
        +guideToRoom(markerId, input, plan) Guidance or CoreError
        +guideToExit(markerId, plan) Guidance or CoreError
        +validateFloorPlan(plan) Defect[]
        +summarizeInspections(bays, records, at) InspectionSummary[]
    }
    class WorkerAdapter {
        +handle(request) Response
        -loadPlan(sessionId) FloorPlan
        -render(parts, i18n) string
    }
    class SessionGuard {
        +resolve(request) Session
        +checkCsrf(request) void
        +checkHoneypot(form) void
    }
    FloorPlan "1" o-- "*" Node
    FloorPlan "1" o-- "*" Edge
    FloorPlan "1" o-- "*" Room
    FloorPlan "1" o-- "*" Marker
    Guidance "1" *-- "*" InstructionPart
    WayfindingCore ..> FloorPlan : reads
    WayfindingCore ..> Guidance : returns
    WayfindingCore ..> CoreError : returns
    WorkerAdapter --> SessionGuard
    WorkerAdapter --> WayfindingCore
```

`WayfindingCore` は `src/core/` の関数群を表す。クラスとしての状態は持たない。

## 16. 状態遷移図

### 16.1 案内札

```mermaid
stateDiagram-v2
    [*] --> Draft : Staff creates marker
    Draft --> Active : Node and facing set, validation passes
    Draft --> Draft : Validation fails (orientation invalid)
    Active --> Active : Facing or node corrected
    Active --> Retired : Staff retires marker
    Retired --> [*] : Daily reset or end of demo
    Active --> [*] : Daily reset or end of demo
    Draft --> [*] : Daily reset or end of demo
```

### 16.2 宿泊客向け案内（1回の読み取り）

```mermaid
stateDiagram-v2
    [*] --> Locating : Open marker page
    Locating --> MarkerError : Not found, retired or orphaned
    Locating --> FloorUnavailable : Floor plan has defects
    Locating --> Located : Location and exit guidance shown
    Located --> Guiding : Room number entered
    Guiding --> RouteShown : Route built
    Guiding --> InputError : Empty, invalid, not found or ambiguous
    InputError --> Guiding : Room number re-entered
    RouteShown --> Guiding : Another room number entered
    Located --> ExitShown : Exit guidance opened
    ExitShown --> NoExit : No exit available
    MarkerError --> [*]
    FloorUnavailable --> [*]
    RouteShown --> [*]
    NoExit --> [*]
```

### 16.3 セッション

```mermaid
stateDiagram-v2
    [*] --> Active : First visit, template copied
    Active --> Active : Request within limits
    Active --> Expired : 30 min idle or 12 h since issue
    Active --> Ended : End demo
    Active --> Expired : Daily reset at JST 03:00
    Expired --> [*]
    Ended --> [*]
```

## 17. ユースケース図

```mermaid
flowchart LR
    Guest(["Guest"])
    Staff(["Staff role"])
    Cron(["Cron Trigger"])

    subgraph System["corridor-compass (demo)"]
        UC1(["See current bay and room range"])
        UC2(["Get route to a room"])
        UC3(["Get route to elevator hall"])
        UC4(["See route to nearest available exit"])
        UC5(["Edit floor plan"])
        UC6(["Register and print markers"])
        UC7(["Switch exit availability"])
        UC8(["Record exit sign inspection"])
        UC9(["See inspection summary"])
        UC10(["Check floor plan defects"])
        UC11(["End demo"])
        UC12(["Reset all data daily"])
    end

    Guest --> UC1
    Guest --> UC2
    Guest --> UC3
    Guest --> UC4
    Staff --> UC5
    Staff --> UC6
    Staff --> UC7
    Staff --> UC8
    Staff --> UC9
    Staff --> UC11
    Guest --> UC11
    UC5 -.->|"includes"| UC10
    UC7 -.->|"includes"| UC10
    UC2 -.->|"includes"| UC1
    Cron --> UC12
```

## 18. 対象外

- 消防法令上の誘導灯・避難経路図の代替
- 実在の施設の平面データ（デモは架空の見本の廊下だけを扱う）
- 宿泊予約・客室管理システムとの連携
- 屋内測位（ビーコン・Wi-Fi測位）による自動の現在地取得
- 階段・エレベーターをまたぐ経路の詳細（別の階は「その階へ移動」までを案内する）
- 係員の認証、利用状況の測定、稼働監視、保守（デモ版の定義による）
