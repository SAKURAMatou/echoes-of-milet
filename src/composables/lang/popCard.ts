import { computed } from 'vue'
import { useRoute } from 'vue-router'

const zh = {
  title: '立体卡与立牌',
  lead: '把照片装进画框，人物会从里面探出来；也可以做成亚克力立牌转着看。照片只在你的浏览器里处理，不会上传。',
  kindLabel: '样式',
  kinds: { card: '立体卡', stand: '立牌' },
  stage: {
    label: '立体预览，左右拖动可以转动，也可以用左右方向键',
    hint: { card: '左右拖动，拖得够远会翻面', stand: '左右拖动，可以转一整圈' },
    flip: '翻面',
    tilt: '倾斜手机',
    tiltFailed: '这里用不了倾斜感应，请用手指拖动。',
    loading: '正在准备…',
    drop: '松开鼠标，放入照片',
    noWebgl: '这个浏览器不支持 3D 画面，请换一个浏览器试试。',
    noStand: '这张图做不出立牌的轮廓，请换一张人物清楚的照片。',
  },
  sections: { photo: '照片', look: '花纹和颜色', words: '说明' },
  photo: {
    upload: '上传照片',
    album: '从相册选',
    samples: '先用示例看看',
    sampleNames: { jean: 'Jean', 'milet-jean': 'milet 和 Jean' },
    hint: '单人、轮廓清楚的照片效果最好。透明底的图片会直接使用。',
    statuses: {
      opening: '正在打开照片…',
      cutting: '正在抠出人物…',
      downloading: '正在下载精细抠图模型 {percent}%…',
      refining: '正在精细抠图，约 10 秒…',
    },
    issues: {
      decode: '这张图片打不开，请换一张。',
      'too-large': '图片太大了，请先缩小再试。',
      'no-person': '没有识别到人物，先把整张照片放进画框。可以点“修补抠图”涂出人物。',
      cutout: '抠图失败，请检查网络后再试。',
      fine: '精细抠图暂时用不了，这次先用快速抠图。',
    },
    fine: '精细抠图',
    fineNote: '头发和手更完整，适合真人照片；插画请关掉。首次要下载约 50 MB，每张约 10 秒。',
    repair: '修补抠图',
    scale: '人物大小',
    x: '左右位置',
    y: '上下位置',
    reset: '恢复自动构图',
  },
  look: {
    note: '照片、名字和日期相同，花纹就相同；改了其中一个，就会变成另一张。',
    pattern: '花纹',
    patterns: { auto: '自动', echo: '回声', stars: '星图', contour: '等高线', wave: '声波' },
    rollPattern: '换一个花纹',
    rollColor: '换一组颜色',
  },
  words: {
    title: '名字',
    titlePlaceholder: '例如 milet',
    date: '日期',
    dateNote: '例如看演出的那天，也可以不填。',
    line: '一句话',
    linePlaceholder: '例如 演出名、场馆或想记住的话',
    signature: '签名图案',
    signatures: { both: '正反面', front: '只在正面', back: '只在背面' },
  },
  format: '保存格式',
  formats: { gif: '动图', png: '图片', print: '印刷文件' },
  formatNotes: {
    card: { gif: 'GIF，左右摆动，可以循环播放。', png: 'PNG，1200×1200，保存当前角度。' },
    stand: { gif: 'GIF，转一整圈，可以循环播放。', png: 'PNG，1200×1200，保存当前角度。' },
  },
  print: {
    heading: '实物尺寸',
    size: '人物大小',
    sizeNote: '按人物最长的一边算。预览的透明边和板厚会跟着变，和印刷文件一致。',
    tongue: '插脚宽度',
    tongueNote: '插进底座的那一截。厂家有固定底座时，按他们的尺寸改。',
    sizes:
      '成品 {width}×{height} mm（含透明边和插脚），底座 {baseWidth}×{baseDepth} mm，插脚宽 {tongue} mm，按 {thickness} mm 厚的板设计。',
    clarity: {
      good: '照片约 {dpi} dpi，够清楚。',
      fair: '照片约 {dpi} dpi，能印，近看会有点软。',
      low: '照片只有约 {dpi} dpi，印出来会糊。请选小一点的尺寸，或换一张更大的照片。',
    },
    note: 'ZIP，里面有画面、白墨、切割线和说明，用来找厂家制作实物。',
    roughCut:
      '现在用的是快速抠图，边缘比较粗。印之前建议在电脑上打开“精细抠图”，或点“修补抠图”修一下。',
    result: {
      title: '印刷文件做好了',
      hint: '这张是示意图，粉色线是切割线。下单前请先看压缩包里的说明，再和厂家确认插槽尺寸。',
      app: '微信等应用里下载不了压缩包，请用浏览器打开本页。',
    },
    files: {
      pdf: '印刷文件.pdf',
      standArt: '立牌-画面.png',
      standWhite: '立牌-白墨.png',
      baseArt: '底座-画面.png',
      baseWhite: '底座-白墨.png',
      proof: '示意图.png',
      readme: '说明.txt',
    },
    readme: `立牌印刷文件  {code}

一、成品尺寸
立牌：宽 {width} × 高 {height} mm（含透明边和插脚）
底座：宽 {baseWidth} × 深 {baseDepth} mm
板厚：按 {thickness} mm 透明亚克力设计
插脚：宽 {tongue} mm，长 {thickness} mm
插槽：{tongue} × {thickness} mm

二、文件
{pdf}
  1:1 尺寸，共 4 页：立牌画面、立牌白墨、底座画面、底座白墨。每页都有切割线。
  切割线是矢量线，专色名称 CutContour；白墨的专色名称是 White。切割线只用来切割，不要印出来。
{standArt}、{standWhite}、{baseArt}、{baseWhite}
  {print} dpi，透明底。白墨图里黑色的地方表示要印白墨。同一块板的两张图大小相同，可以直接重叠。
{proof}
  只用来核对形状和尺寸，不要拿去印。

三、下单前请和厂家确认
1. 插槽按 {thickness} mm 的标称厚度画，没有另加余量。板材的实际厚度有误差，请厂家按自己的设备调整。
2. 厂家有固定的底座或插脚尺寸时，以厂家为准。可以回到页面修改“插脚宽度”，再生成一次。
3. 画面到切割线留了 3 mm 透明边，没有做出血。白墨比画面往里缩 {inset} mm。
4. 画面是正向的，没有镜像。如果印在板的背面，请厂家处理镜像。
5. 颜色是 RGB。厂家要求 CMYK 时需要转换，亮蓝、亮紫和荧光色会变暗，建议先看打样。
6. 照片约 {dpi} dpi。低于 150 时印出来会糊。

四、授权
照片和签名图案涉及肖像权和著作权，厂家可能会要求授权证明。
这是粉丝自制的内容，不是官方周边，仅供个人收藏，请不要销售。
`,
  },
  save: '生成',
  saving: '正在生成…',
  failed: '生成失败，请再试一次。',
  result: {
    title: '做好了',
    close: '关闭',
    share: '分享或保存',
    download: '下载',
    hint: '手机上长按图片可以保存到相册。',
    app: '',
    oversize: '画面比较复杂，文件有 {size} KB，有些应用可能不会自动播放。可以改存图片。',
    reduced: '为了控制大小，颜色减少了一些。',
  },
  notice:
    '粉丝自制，不是官方周边，签名图案是印刷效果，不是亲笔签名。请使用自己有权使用的照片，成品仅供个人收藏，本站不会保存或公开。编号由内容算出，只代表这一张的内容，不代表全站第几张。',
}

export type PopCardText = typeof zh

const ja: PopCardText = {
  title: '立体カード＆アクスタ',
  lead: '写真を額に入れると、人物が飛び出して見えます。アクリルスタンド風にして回すこともできます。写真はブラウザの中だけで処理し、送信しません。',
  kindLabel: 'スタイル',
  kinds: { card: '立体カード', stand: 'アクスタ' },
  stage: {
    label: '立体プレビュー。左右にドラッグ、または左右の矢印キーで回せます',
    hint: {
      card: '左右にドラッグ。大きく動かすと裏返ります',
      stand: '左右にドラッグで一周できます',
    },
    flip: '裏返す',
    tilt: '傾ける',
    tiltFailed: '傾きセンサーを使えませんでした。指でドラッグしてください。',
    loading: '準備中…',
    drop: 'ここに写真をドロップ',
    noWebgl: 'このブラウザは 3D 表示に対応していません。別のブラウザでお試しください。',
    noStand: 'この画像からは輪郭を作れませんでした。人物がはっきり写った写真をお使いください。',
  },
  sections: { photo: '写真', look: '模様と色', words: '説明' },
  photo: {
    upload: '写真を選ぶ',
    album: 'アルバムから',
    samples: 'サンプルで試す',
    sampleNames: { jean: 'Jean', 'milet-jean': 'milet と Jean' },
    hint: '一人で、輪郭がはっきりした写真がおすすめです。背景が透明な画像はそのまま使います。',
    statuses: {
      opening: '写真を開いています…',
      cutting: '人物を切り抜いています…',
      downloading: '高精度モデルをダウンロード中 {percent}%…',
      refining: '高精度で切り抜き中…約10秒',
    },
    issues: {
      decode: 'この画像を開けませんでした。別の画像をお試しください。',
      'too-large': '画像が大きすぎます。縮小してからお試しください。',
      'no-person':
        '人物が見つからなかったので、写真全体を額に入れました。「切り抜きを修正」で人物を塗ることもできます。',
      cutout: '切り抜きに失敗しました。通信環境を確認してもう一度お試しください。',
      fine: '高精度の切り抜きを使えませんでした。今回は通常の切り抜きを使います。',
    },
    fine: '高精度で切り抜く',
    fineNote:
      '髪や手がきれいに残ります。イラストではオフにしてください。初回は約 50 MB のダウンロード、1枚約10秒です。',
    repair: '切り抜きを修正',
    scale: '人物の大きさ',
    x: '左右の位置',
    y: '上下の位置',
    reset: '自動の配置に戻す',
  },
  look: {
    note: '写真・名前・日付が同じなら模様も同じです。どれかを変えると、別の一枚になります。',
    pattern: '模様',
    patterns: { auto: 'おまかせ', echo: 'こだま', stars: '星図', contour: '等高線', wave: '音波' },
    rollPattern: '模様を変える',
    rollColor: '色を変える',
  },
  words: {
    title: '名前',
    titlePlaceholder: '例：milet',
    date: '日付',
    dateNote: 'ライブに行った日など。空欄でもかまいません。',
    line: 'ひとこと',
    linePlaceholder: '例：公演名、会場、残したいことば',
    signature: 'サインの模様',
    signatures: { both: '両面', front: '表だけ', back: '裏だけ' },
  },
  format: '保存形式',
  formats: { gif: 'GIF', png: '画像', print: '印刷用' },
  formatNotes: {
    card: { gif: '左右に揺れる GIF です。', png: 'PNG、1200×1200。今の角度を保存します。' },
    stand: { gif: '一周する GIF です。', png: 'PNG、1200×1200。今の角度を保存します。' },
  },
  print: {
    heading: '実物のサイズ',
    size: '人物の大きさ',
    sizeNote:
      '人物のいちばん長い辺の長さです。プレビューの余白と板の厚みも変わり、印刷用データと同じ形になります。',
    tongue: '差し込みの幅',
    tongueNote: '台座に差し込む部分です。印刷会社の台座を使うときは、その寸法に合わせてください。',
    sizes:
      '仕上がり {width}×{height} mm（余白と差し込みを含む）、台座 {baseWidth}×{baseDepth} mm、差し込み幅 {tongue} mm、厚さ {thickness} mm の板を想定。',
    clarity: {
      good: '写真は約 {dpi} dpi。きれいに印刷できます。',
      fair: '写真は約 {dpi} dpi。印刷できますが、近くで見ると少し甘くなります。',
      low: '写真は約 {dpi} dpi しかなく、ぼやけます。小さいサイズにするか、大きい写真をお使いください。',
    },
    note: 'ZIP。絵柄・白版・カットラインと説明が入っています。印刷会社に実物を注文するためのデータです。',
    roughCut:
      '通常の切り抜きのため、縁が少し粗くなっています。印刷の前に、パソコンで「高精度で切り抜く」をオンにするか、「切り抜きを修正」で整えるのがおすすめです。',
    result: {
      title: '印刷用データができました',
      hint: 'これは確認用の図で、ピンクの線がカットラインです。注文の前に ZIP の中の説明を読み、差し込み口の寸法を印刷会社に確認してください。',
      app: 'LINE などのアプリ内では ZIP を保存できないことがあります。ブラウザで開いてください。',
    },
    files: {
      pdf: '印刷用データ.pdf',
      standArt: '本体-絵柄.png',
      standWhite: '本体-白版.png',
      baseArt: '台座-絵柄.png',
      baseWhite: '台座-白版.png',
      proof: '確認図.png',
      readme: '説明.txt',
    },
    readme: `アクリルスタンド印刷用データ  {code}

1. 仕上がりサイズ
本体：幅 {width} × 高さ {height} mm（余白と差し込みを含む）
台座：幅 {baseWidth} × 奥行 {baseDepth} mm
板厚：透明アクリル {thickness} mm を想定
差し込み：幅 {tongue} mm、長さ {thickness} mm
差し込み口：{tongue} × {thickness} mm

2. ファイル
{pdf}
  原寸、全4ページ：本体の絵柄、本体の白版、台座の絵柄、台座の白版。各ページにカットラインが入っています。
  カットラインはベクターの線で、特色名は CutContour です。白版の特色名は White です。カットラインは印刷しないでください。
{standArt}、{standWhite}、{baseArt}、{baseWhite}
  {print} dpi、背景は透明。白版は、黒い部分に白インクを刷るという意味です。同じ板の2枚は同じ大きさで、そのまま重なります。
{proof}
  形と寸法の確認用です。印刷には使わないでください。

3. 注文の前に印刷会社へ確認してください
(1) 差し込み口は板厚 {thickness} mm ちょうどで描いてあり、余裕は加えていません。板の厚みには誤差があるため、設備に合わせた調整を依頼してください。
(2) 台座や差し込みの寸法が決まっている場合は、印刷会社の指定に合わせてください。ページの「差し込みの幅」を変えて作り直せます。
(3) 絵柄からカットラインまで 3 mm の余白があり、塗り足しはありません。白版は絵柄より {inset} mm 内側です。
(4) 絵柄は正像で、反転していません。裏面に印刷する場合は、反転を依頼してください。
(5) 色は RGB です。CMYK に変換すると、明るい青や紫は暗くなります。色校正をおすすめします。
(6) 写真は約 {dpi} dpi です。150 を下回るとぼやけます。

4. 権利について
写真とサインの模様には肖像権と著作権が関わります。印刷会社から許諾の証明を求められることがあります。
ファンメイドで、公式グッズではありません。個人で楽しむためのもので、販売しないでください。
`,
  },
  save: '作成する',
  saving: '作成中…',
  failed: '作成に失敗しました。もう一度お試しください。',
  result: {
    title: 'できました',
    close: '閉じる',
    share: '共有・保存',
    download: 'ダウンロード',
    hint: 'スマホでは画像を長押しすると写真に保存できます。',
    app: '',
    oversize:
      '絵柄が細かく、{size} KB あります。アプリによっては自動再生されないことがあります。画像での保存もお試しください。',
    reduced: 'サイズを抑えるため色数を少し減らしました。',
  },
  notice:
    'ファンメイドで、公式グッズではありません。サインの模様は印刷風のもので、直筆ではありません。使用する権利のある写真をお使いください。作品は個人で楽しむためのもので、当サイトが保存・公開することはありません。番号は内容から計算したもので、通し番号ではありません。',
}

export function usePopCardText() {
  const route = useRoute()
  return computed(() => (route.params.lang === 'ja' ? ja : zh))
}
