// Fingering guide: the common "home grip" approach. Fingertricks differ between cubers,
// so these are standard suggestions, not the only way.
// Every entry is [中文, English].

// base move -> by direction: cw, ccw, double
const T = {
  R: [
    ['右手手腕向上轉（拇指留在前面，不要換握）', 'Right wrist turns up (thumb stays on front, no regrip)'],
    ['右手手腕向下轉回', 'Right wrist turns back down'],
    ['右手手腕連續轉兩次（或右食指＋右中指雙撥）', 'Right wrist turns twice (or right index + middle double flick)'],
  ],
  L: [
    ['左手手腕向下轉（左拇指稍微往中間讓開）', 'Left wrist turns down (slide the left thumb slightly toward the centre)'],
    ['左手手腕向上轉（左拇指稍微往中間讓開）', 'Left wrist turns up (slide the left thumb slightly toward the centre)'],
    ['左手手腕連續轉兩次', 'Left wrist turns twice'],
  ],
  U: [
    ['右手食指由右往左撥一下', 'Right index flicks the top layer from right to left'],
    ['左手食指由左往右撥一下', 'Left index flicks the top layer from left to right'],
    ['右手：食指撥一下，緊接著右中指再撥一下（雙撥）。若前後步驟用的是左手，也可以改成左手食指→左中指', 'RIGHT hand: index flick, then the right middle finger flicks right behind it (double flick). If the moves around it use the left hand, do it with the LEFT hand instead: left index, then left middle finger'],
  ],
  D: [
    ['左手無名指由左往右撥一下（需要時可先換握，當作 U 來轉）', 'Left ring finger flicks the bottom layer (or regrip and treat it as U)'],
    ['右手無名指由右往左撥一下（需要時可先換握，當作 U 來轉）', 'Right ring finger flicks the bottom layer (or regrip and treat it as U)'],
    ['左手無名指與右手無名指各撥一下，或換握當作 U2', 'Flick with one ring finger, then the other, or regrip and treat it as U2'],
  ],
  F: [
    ['右手食指往上撥前面一下（像撥 U 一樣）', 'Right index flicks the front layer upward (like a U flick)'],
    ['右手拇指從前面往上推', 'Right thumb pushes the front layer upward'],
    ['右手食指連撥兩下（或右拇指推兩下）', 'Right index double flick (or two right-thumb pushes)'],
  ],
  B: [
    ['B 面很難直接轉：把魔方整個翻過來，讓 B 面朝上，當作 U 來撥', 'B is awkward: rotate the whole cube so B is on top and flick it like U'],
    ['同 B：換握，當作 U′ 來撥', 'Same as B: regrip and flick it like U′'],
    ['換握，當作 U2 來撥', 'Regrip and do it like U2'],
  ],
  M: [
    ['右手無名指（或中指）從中間層往下拉', 'Right ring (or middle) finger pulls the middle layer down'],
    ['右手食指或中指從中間層往上推', 'Right index or middle finger pushes the middle layer up'],
    ['右手無名指與中指連續拉兩下', 'Two quick pulls with the right ring and middle fingers'],
  ],
  E: [
    ['用左手或右手的食指／中指推中間水平層', 'Push the horizontal middle layer with an index or middle finger'],
    ['反方向推中間水平層', 'Push the middle layer the other way'],
    ['連推兩次', 'Push twice'],
  ],
  S: [
    ['用右手食指／中指推前後之間的中間層', 'Push the standing middle layer with the right index or middle finger'],
    ['反方向推', 'Push the other way'],
    ['連推兩次', 'Push twice'],
  ],
  r: [
    ['右手手腕向上轉，右中指與無名指一起帶動中間層', 'Right wrist turns up, with the right middle and ring fingers carrying the middle layer'],
    ['右手手腕向下轉，右中指與無名指一起帶動中間層', 'Right wrist turns down, with the right middle and ring fingers carrying the middle layer'],
    ['右手手腕連續轉兩次', 'Right wrist turns twice'],
  ],
  l: [
    ['左手手腕向下轉，連同中間層一起', 'Left wrist turns down, taking the middle layer with it'],
    ['左手手腕向上轉，連同中間層一起', 'Left wrist turns up, taking the middle layer with it'],
    ['左手手腕連續轉兩次', 'Left wrist turns twice'],
  ],
  u: [
    ['右手食指與中指一起往左撥（上面兩層）', 'Right index and middle fingers flick the top two layers together'],
    ['左手食指與中指一起往右撥（上面兩層）', 'Left index and middle fingers flick the top two layers together'],
    ['右手食指與中指連撥兩下', 'Right index and middle double flick'],
  ],
  f: [
    ['右手食指與中指一起往上撥（前面兩層）', 'Right index and middle fingers flick the front two layers up'],
    ['右手拇指往上推（前面兩層）', 'Right thumb pushes the front two layers up'],
    ['右手連撥兩下', 'Two flicks with the right hand'],
  ],
  d: [
    ['換握，當作 U′ 與 E 的組合，或用左手無名指撥', 'Regrip, or flick with the left ring finger'],
    ['換握，或用右手無名指撥', 'Regrip, or flick with the right ring finger'],
    ['換握後撥兩次', 'Regrip and flick twice'],
  ],
  b: [
    ['換握，把 B 面轉到上面再撥', 'Regrip so B is on top, then flick'],
    ['換握，把 B 面轉到上面再撥', 'Regrip so B is on top, then flick'],
    ['換握後撥兩次', 'Regrip and flick twice'],
  ],
  x: [
    ['兩手一起把整個魔方往前上方翻（像 R 的方向）；右手負責轉，左手跟著放鬆', 'Rotate the whole cube forward-up (the direction of R): the right hand drives, the left hand follows'],
    ['兩手一起把整個魔方往後下方翻（像 R′ 的方向）', 'Rotate the whole cube backward-down (the direction of R′)'],
    ['整個魔方連翻兩次', 'Rotate the whole cube twice'],
  ],
  y: [
    ['整個魔方向左轉：右食指帶動頂層，同時左手跟著轉', 'Turn the whole cube to the left: the right index drives the top, the left hand follows'],
    ['整個魔方向右轉：左食指帶動頂層，同時右手跟著轉', 'Turn the whole cube to the right: the left index drives the top, the right hand follows'],
    ['整個魔方水平轉 180°', 'Turn the whole cube 180° horizontally'],
  ],
  z: [
    ['整個魔方順時針傾倒（像 F 的方向）：右手往下壓、左手往上抬', 'Tilt the whole cube clockwise (the direction of F): right hand down, left hand up'],
    ['整個魔方逆時針傾倒（像 F′ 的方向）', 'Tilt the whole cube counter-clockwise (the direction of F′)'],
    ['整個魔方傾倒 180°', 'Tilt the whole cube 180°'],
  ],
};

// text like "R", "U'", "U2", "r'", "M2" -> [zh, en]
export function fingerFor(text) {
  const m = /^([RLUDFBMESrludfbxyz])(2|'|’)?/.exec(text || '');
  if (!m) return null;
  const row = T[m[1]]; if (!row) return null;
  return row[m[2] === '2' ? 2 : m[2] ? 1 : 0];
}
