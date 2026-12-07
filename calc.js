/* 점수 집계 규칙 (구글 시트 수식과 동일)
   - 전문 심사위원 5명(심사위원장 포함): 전부 합산
   - 참가자 심사위원 7명: 본인 제외 6명 중 최고점·최저점 1개씩 빼고 4명 합산
   - 순위: RANK.EQ (동점은 같은 순위) */
(function (root) {
  'use strict';
  var EXPERTS = ['도희철 전무', '정혜정 부장', '허지웅 차장', '김혜진 팀장', '박건우 가수'];
  var ROLES = { '도희철 전무': '심사위원장' };
  var PEERS = ['조현우', '정하율', '최승환', '배은상', '배수진', '배지우', '김아현'];
  var CONTESTANTS = PEERS.slice();
  var JUDGES = EXPERTS.concat(PEERS);
  var CRITERIA = [
    { key: 'vocal', label: '가창력', min: 30, max: 50 },
    { key: 'stage', label: '무대 장악력', min: 18, max: 30 },
    { key: 'prep', label: '준비 및 개성', min: 12, max: 20 }
  ];
  var NEEDED = EXPERTS.length + PEERS.length - 1; // 참가자 1명당 받아야 할 점수 수 (11)

  function rowTotal(r) { return r.vocal + r.stage + r.prep; }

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
      return {
        order: i + 1, name: c, cells: cells,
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

  // 구글 시트 '최종결과' 레이아웃과 같은 순서의 탭 구분 텍스트 (순서, 참가자명, 심사위원 12명, 총점, 순위)
  function toTSV(results) {
    var head = ['순서', '참가자명'].concat(JUDGES, ['최종 총점', '최종 순위']);
    var lines = [head.join('\t')];
    results.forEach(function (r) {
      var row = [r.order, r.name];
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
    EXPERTS: EXPERTS, ROLES: ROLES, PEERS: PEERS, CONTESTANTS: CONTESTANTS, JUDGES: JUDGES,
    CRITERIA: CRITERIA, NEEDED: NEEDED, rowTotal: rowTotal, compute: compute, toTSV: toTSV
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calc = api;
})(this);
