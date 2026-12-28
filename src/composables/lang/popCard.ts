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
  formats: { gif: '动图', png: '图片' },
  formatNotes: {
    card: { gif: 'GIF，左右摆动，可以循环播放。', png: 'PNG，1200×1200，保存当前角度。' },
    stand: { gif: 'GIF，转一整圈，可以循环播放。', png: 'PNG，1200×1200，保存当前角度。' },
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
  formats: { gif: 'GIF', png: '画像' },
  formatNotes: {
    card: { gif: '左右に揺れる GIF です。', png: 'PNG、1200×1200。今の角度を保存します。' },
    stand: { gif: '一周する GIF です。', png: 'PNG、1200×1200。今の角度を保存します。' },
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
