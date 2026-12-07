/* 점수 집계 규칙 (구글 시트 수식과 동일)
   - 전문 심사위원 4명: 전부 합산
   - 참가자 심사위원 7명: 본인 제외 6명 중 최고점·최저점 1개씩 빼고 4명 합산
   - 최종 총점 800점 만점, 순위: RANK.EQ (동점은 같은 순위) */
(function (root) {
  'use strict';
  var EXPERTS = ['정혜정 부장', '허지웅 차장', '김혜진 팀장', '박건우 가수'];
  var ROLES = {};
  var PEERS = ['조현우', '정하율', '최승환', '배은상', '배수진', '배지우', '김아현'];
  // 공연 순서대로. 키(이름)는 심사위원 이름과 같아야 본인 채점이 빠집니다.
  var CONTESTANTS = PEERS.slice();
  var INFO = {
    '조현우': { label: '조현우', song: '폴킴_화이트', kind: '남자솔로' },
    '정하율': { label: '정하율', song: '위키드_Defying Gravity', kind: '여자솔로' },
    '최승환': { label: '최승환&조미진', song: '김현철_이소라의 그대안의 블루', kind: '남녀 듀엣' },
    '배은상': { label: '배은상', song: '임영웅_별빛 같은 나의 사랑아', kind: '남자솔로' },
    '배수진': { label: '배수진', song: '이영현_연', kind: '여자솔로' },
    '배지우': { label: '배지우', song: '장범준_노래방에서', kind: '남자솔로' },
    '김아현': { label: '김아현', song: '자우림_하하하쏭', kind: '여자솔로' }
  };
  var JUDGES = EXPERTS.concat(PEERS);
  // 항목별 최저점 = 만점의 60% (100점 만점에 최저 60점)
  var CRITERIA = [
    { key: 'vocal', label: '가창력', min: 30, max: 50 },
    { key: 'stage', label: '무대 장악력', min: 18, max: 30 },
    { key: 'prep', label: '준비 및 개성', min: 12, max: 20 }
  ];
  var NEEDED = EXPERTS.length + PEERS.length - 1; // 참가자 1명당 받아야 할 점수 수 (10)
  var MAX_TOTAL = (EXPERTS.length + PEERS.length - 3) * 100; // 800

  function rowTotal(r) { return r.vocal + r.stage + r.prep; }
  function info(c) { return INFO[c] || { label: c, song: '', kind: '' }; }

  function compute(rows) {
    var by = {};
    rows.forEach(function (r) {
      if (CONTESTANTS.indexOf(r.contestant) < 0 || JUDGES.indexOf(r.judge) < 0 || r.judge === r.contestant) return;
      (by[r.contestant] = by[r.contestant] || {})[r.judge] = rowTotal(r);
    });

    var out = CONTESTANTS.map(function (c, i) {
      var s = by[c] || {};
      var cells = {};
      var expertSum = 0, expertCount = 0;
      EXPERTS.forEach(function (j) {
        var v = s[j] == null ? null : s[j];
        cells[j] = { value: v };
        if (v != null) { expertSum += v; expertCount++; }
      });

      var peerJudges = [];
      PEERS.forEach(function (j) {
        if (j === c) { cells[j] = { value: null, self: true }; return; }
        var v = s[j] == null ? null : s[j];
        cells[j] = { value: v };
        if (v != null) peerJudges.push(j);
      });

      var peerRaw = peerJudges.reduce(function (a, j) { return a + s[j]; }, 0);
      var peerSum = peerRaw;
      if (peerJudges.length >= 3) {
        var maxJ = peerJudges[0];
        peerJudges.forEach(function (j) { if (s[j] > s[maxJ]) maxJ = j; });
        var rest = peerJudges.filter(function (j) { return j !== maxJ; });
        var minJ = rest[0];
        rest.forEach(function (j) { if (s[j] < s[minJ]) minJ = j; });
        peerSum = peerRaw - s[maxJ] - s[minJ];
        cells[maxJ].dropped = 'max';
        cells[minJ].dropped = 'min';
      }

      var done = expertCount + peerJudges.length;
      var inf = info(c);
      return {
        order: i + 1, name: c, label: inf.label, song: inf.song, kind: inf.kind, cells: cells,
        expertSum: expertSum, expertCount: expertCount,
        peerRaw: peerRaw, peerSum: peerSum, peerCount: peerJudges.length,
        done: done, needed: NEEDED, complete: done === NEEDED,
        total: expertSum + peerSum
      };
    });

    out.forEach(function (r) {
      r.rank = 1 + out.filter(function (o) { return o.total > r.total; }).length;
    });
    return out;
  }

  // 엑셀 붙여넣기용 탭 구분 텍스트 (순서, 곡명, 참가자명, 심사위원 11명, 총점, 순위)
  function toTSV(results) {
    var head = ['순서', '곡명', '참가자명'].concat(JUDGES, ['최종 총점', '최종 순위']);
    var lines = [head.join('\t')];
    results.forEach(function (r) {
      var row = [r.order, r.song, r.label];
      JUDGES.forEach(function (j) {
        var cell = r.cells[j];
        row.push(cell.self || cell.value == null ? '' : cell.value);
      });
      row.push(r.total, r.rank);
      lines.push(row.join('\t'));
    });
    return lines.join('\n');
  }

  var api = {
    EXPERTS: EXPERTS, ROLES: ROLES, PEERS: PEERS, CONTESTANTS: CONTESTANTS, JUDGES: JUDGES, INFO: INFO,
    CRITERIA: CRITERIA, NEEDED: NEEDED, MAX_TOTAL: MAX_TOTAL,
    rowTotal: rowTotal, info: info, compute: compute, toTSV: toTSV
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calc = api;
})(this);
