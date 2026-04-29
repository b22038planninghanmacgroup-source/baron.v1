const COMPANY_THEMES = {
  '삼안': { main: '#E8620A', light: '#FAD4B8' },
  '한맥기술': { main: '#C41E1E', light: '#F5C0C0' },
  '장헌산업': { main: '#3AAEAA', light: '#B8E8E6' },
  'PTC': { main: '#7B52C8', light: '#D8CCEF' },
  '한라산업개발': { main: '#2C72C8', light: '#B8D4F0' },
  '장헌': { main: '#C42020', light: '#F5C0C0' },
  '바론': { main: '#1A3A8C', light: '#B8C8E8' }
};
const COMPANIES = Object.keys(COMPANY_THEMES);

let allData = [];
let currentYear = 2026;
let selectedCo = null;
let selectedType = null;
let coTabMode = 'order';
let tableMode = 'monthly';
let histRange = 10;
let charts = {};

window.onload = () => {
  const params = new URLSearchParams(window.location.search);
  const coParam = params.get('co');
  const typeParam = params.get('type');
  const yearParam = params.get('year');
  const saved = localStorage.getItem('hanmaek_dashboard_data');
  if (saved) {
    allData = JSON.parse(saved);
    if (yearParam) currentYear = parseInt(yearParam);
    if (coParam || typeParam) {
      document.body.classList.add('detail-mode');
      selectedCo = coParam;
      selectedType = typeParam;
      if (selectedCo) {
        document.getElementById('sel-co-name').textContent = selectedCo;
        document.getElementById('detail-accent').style.backgroundColor = COMPANY_THEMES[selectedCo]?.main || '#1A3A5C';
      } else if (selectedType) {
        const typeNames = { 
          'ot': '전체 수주 목표 비교', 'oa': '전체 수주 실적 비교', 'or': '가족사별 수주 달성률', 
          'rt': '전체 매출 목표 비교', 'ra': '전체 매출 실적 비교', 'rr': '가족사별 매출 달성률', 
          'bl': '가족사별 수주잔고 현황' 
        };
        document.getElementById('sel-co-name').textContent = typeNames[selectedType] || '전체 지표 비교';
        document.getElementById('detail-accent').style.backgroundColor = '#1A3A5C';
      }
      initDashboard();
    } else {
      initDashboard();
    }
  }
};

function initDashboard() {
  const years = [...new Set(allData.map(d=>d.year))].sort((a,b)=>b-a);
  const sel = document.getElementById('year-sel');
  if (sel) {
    sel.innerHTML = years.map(y=>`<option value="${y}" ${y===currentYear?'selected':''}>${y}년</option>`).join('');
  }
  renderAll();
}

function renderAll() {
  if (!allData.length) return;
  if (document.body.classList.contains('detail-mode')) {
    renderDetail();
  } else {
    document.getElementById('overview-empty').style.display = 'none';
    document.getElementById('overview-content').style.display = 'flex';
    renderGroupKPIs();
    renderCoGrid();
    renderBacklogChart();
    renderHistoryChart();
  }
}

function sum(arr, k) { return arr.reduce((s,d)=>s+(d[k]||0), 0); }
function fmt(n) { return Math.round(n).toLocaleString(); }

function renderGroupKPIs() {
  const yd = allData.filter(d=>d.year===currentYear);
  const oa=sum(yd,'oActual'), ot=sum(yd,'oTarget'), ra=sum(yd,'rActual'), rt=sum(yd,'rTarget');
  const or=ot>0?Math.round(oa/ot*100):0, rr=rt>0?Math.round(ra/rt*100):0;
  
  const getRateColor = r => {
    if (r >= 80) return 'green';
    if (r >= 60) return 'yellow';
    if (r >= 30) return 'orange';
    return 'red';
  };

  const orderKPIs = [
    { id:'ot', l:'수주 목표', v:fmt(ot), s:'', c:'' },
    { id:'oa', l:'수주 실적', v:fmt(oa), s:'', c:'' },
    { id:'or', l:'수주 달성률', v:or+'%', s:'', c:getRateColor(or) }
  ];
  const revKPIs = [
    { id:'rt', l:'매출 목표', v:fmt(rt), s:'', c:'' },
    { id:'ra', l:'매출 실적', v:fmt(ra), s:'', c:'' },
    { id:'rr', l:'매출 달성률', v:rr+'%', s:'', c:getRateColor(rr) }
  ];
  const backlogKPI = { id:'bl', l:'총 수주잔고', v:fmt(Math.max(0,oa-ra)), s:'미전환 물량', c:'' };

  const renderK = k => `
    <div class="kpi-card ${k.c}" onclick="selectGroupKPI('${k.id}')" style="cursor:pointer">
      <div class="kpi-label">${k.l}</div>
      <div class="kpi-value">${k.v}<span class="kpi-unit">${k.v.includes('%')?'':'억'}</span></div>
      <div style="font-size:12px; font-weight:700; color:var(--text-secondary)">${k.s}</div>
    </div>`;

  document.getElementById('group-kpi').innerHTML = `
    <div class="kpi-group">
      <div class="kpi-group-label">수주 현황</div>
      <div class="kpi-group-cards">${orderKPIs.map(renderK).join('')}</div>
    </div>
    <div class="kpi-group red-theme">
      <div class="kpi-group-label">매출 현황</div>
      <div class="kpi-group-cards">${revKPIs.map(renderK).join('')}</div>
    </div>
    <div class="kpi-group">
      <div class="kpi-group-label">수주 잔고</div>
      <div class="kpi-group-cards">${renderK(backlogKPI)}</div>
    </div>
  `;
}

function renderCoGrid() {
  const yd = allData.filter(d=>d.year===currentYear);
  const grid = document.getElementById('co-grid');
  
  const sectors = [
    { name: 'ENG. Business', cos: ['삼안', '한맥기술'] },
    { name: 'Manufacture & Construction', cos: ['장헌산업', '장헌', 'PTC'] },
    { name: '환경 EPC & 운영', cos: ['한라산업개발'] },
    { name: '기술서비스', cos: ['바론'] }
  ];

  grid.innerHTML = sectors.map(sector => {
    const cardsHtml = sector.cos.map(co => {
      const rows = yd.filter(d=>d.co===co);
      const theme = COMPANY_THEMES[co];
      if (!theme) return '';
      
      const ot = sum(rows, 'oTarget'), oa = sum(rows, 'oActual'), or = ot>0?Math.round(oa/ot*100):0;
      const rt = sum(rows, 'rTarget'), ra = sum(rows, 'rActual'), rr = rt>0?Math.round(ra/rt*100):0;
      
      return `
        <div class="co-card" onclick="selectCo('${co}')" style="background:${theme.light}10; border-left:4px solid ${theme.main}; padding:12px 16px">
          <div class="co-name" style="color:var(--text-primary); margin-bottom:8px; font-size:18px"><span class="co-dot" style="background:${theme.main}"></span>${co}</div>
          
          <div style="display:flex; flex-direction:column; gap:4px">
            <div class="co-sub-group">
              <div class="co-stat" style="justify-content:space-between; align-items:flex-end; margin-bottom:2px">
                <span class="l" style="color:var(--accent); font-size:11px">수주실적</span>
                <span style="font-size:11px; font-weight:800; color:${theme.main}">${or}%</span>
              </div>
              <div class="prog-bar" style="margin:0; background:${theme.main}10; height:18px; position:relative; display:flex; align-items:center">
                <div class="prog-fill" style="width:${Math.min(or,100)}%; background:${theme.main}; height:100%"></div>
                <div style="position:absolute; width:100%; text-align:center; font-size:11px; font-weight:800; color:${or > 55 ? '#fff' : 'var(--text-primary)'}; z-index:1; pointer-events:none">${fmt(oa)} / ${fmt(ot)}억</div>
              </div>
            </div>
            
            <div class="co-sub-group" style="margin-top:2px">
              <div class="co-stat" style="justify-content:space-between; align-items:flex-end; margin-bottom:2px">
                <span class="l" style="color:var(--red); font-size:11px">매출실적</span>
                <span style="font-size:11px; font-weight:800; color:var(--red)">${rr}%</span>
              </div>
              <div class="prog-bar" style="margin:0; background:${theme.main}10; height:18px; position:relative; display:flex; align-items:center">
                <div class="prog-fill" style="width:${Math.min(rr,100)}%; background:repeating-linear-gradient(45deg, ${theme.main}dd, ${theme.main}dd 8px, ${theme.main}aa 8px, ${theme.main}aa 16px); height:100%"></div>
                <div style="position:absolute; width:100%; text-align:center; font-size:11px; font-weight:800; color:${rr > 55 ? '#fff' : 'var(--text-primary)'}; z-index:1; pointer-events:none">${fmt(ra)} / ${fmt(rt)}억</div>
              </div>
            </div>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="co-sector-group" style="flex: ${sector.cos.length}">
        <div class="co-sector-label">${sector.name}</div>
        <div class="co-sector-cards">${cardsHtml}</div>
      </div>`;
  }).join('');
}

function selectCo(co) {
  window.open(window.location.pathname + `?co=${encodeURIComponent(co)}&year=${currentYear}`, '_blank', 'width=1600,height=950');
}

function selectGroupKPI(type) {
  window.open(window.location.pathname + `?type=${encodeURIComponent(type)}&year=${currentYear}`, '_blank', 'width=1600,height=950');
}

function renderDetail() {
  if (selectedCo) {
    renderCoDetail();
  } else if (selectedType) {
    renderGroupComparison();
  }
}

function renderCoDetail() {
  const yd = allData.filter(d=>d.year===currentYear && d.co===selectedCo);
  const oa=sum(yd,'oActual'), ot=sum(yd,'oTarget'), ra=sum(yd,'rActual'), rt=sum(yd,'rTarget');
  const or=ot>0?Math.round(oa/ot*100):0, rr=rt>0?Math.round(ra/rt*100):0;
  const theme = COMPANY_THEMES[selectedCo];

  const groups = [
    {
      title: '수주 현황',
      accent: theme.main,
      cards: [
        { l:'연간 수주 목표', v:fmt(ot), s:'Yearly Target' },
        { l:'누계 수주 실적', v:fmt(oa), s:'Cumulative Actual' },
        { l:'수주 목표 달성률', v:or+'%', s:'Achievement', c:or>=80?'green':or>=60?'yellow':or>=30?'orange':'red' }
      ]
    },
    {
      title: '매출 현황',
      accent: 'var(--red)',
      cards: [
        { l:'연간 매출 목표', v:fmt(rt), s:'Yearly Target' },
        { l:'누계 매출 실적', v:fmt(ra), s:'Cumulative Actual' },
        { l:'매출 목표 달성률', v:rr+'%', s:'Achievement', c:rr>=80?'green':rr>=60?'yellow':rr>=30?'orange':'red' }
      ]
    },
    {
      title: '수주 잔고',
      accent: 'var(--accent-gold)',
      cards: [
        { l:'현재 수주잔고', v:fmt(Math.max(0,oa-ra)), s:'미전환 물량' }
      ]
    }
  ];

  document.getElementById('co-kpi').innerHTML = groups.map(g => `
    <div class="kpi-group" style="flex:${g.cards.length}; display:flex; flex-direction:column; gap:8px">
      <div style="font-size:12px; font-weight:800; color:${g.accent}; padding-left:4px; letter-spacing:0.05em">${g.title}</div>
      <div style="display:flex; gap:12px">
        ${g.cards.map(k => `
          <div class="kpi-card ${k.c || ''}" style="flex:1; min-width:0; padding:15px">
            <div class="kpi-label" style="font-size:12px">${k.l}</div>
            <div class="kpi-value" style="font-size:24px; ${!k.c?'color:'+g.accent:''}">${k.v}<span class="kpi-unit" style="font-size:13px">${k.v.includes('%')?'':'억'}</span></div>
            <div style="font-size:11px; font-weight:600; color:var(--text-muted); margin-top:4px">${k.s}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
  
  renderTrendChart();
  renderTable();
}

function renderGroupComparison() {
  const yd = allData.filter(d=>d.year===currentYear);
  const vals = COMPANIES.map(co => {
    const r = yd.filter(d=>d.co===co);
    if (selectedType === 'ot') return sum(r, 'oTarget');
    if (selectedType === 'oa') return sum(r, 'oActual');
    if (selectedType === 'rt') return sum(r, 'rTarget');
    if (selectedType === 'ra') return sum(r, 'rActual');
    if (selectedType === 'bl') return Math.max(0, sum(r, 'oActual') - sum(r, 'rActual'));
    if (selectedType === 'or') {
      const t = sum(r, 'oTarget');
      return t > 0 ? Math.round(sum(r, 'oActual') / t * 100) : 0;
    }
    if (selectedType === 'rr') {
      const t = sum(r, 'rTarget');
      return t > 0 ? Math.round(sum(r, 'rActual') / t * 100) : 0;
    }
    return 0;
  });

  const unit = (selectedType === 'or' || selectedType === 'rr') ? '%' : '억';
  const label = document.getElementById('sel-co-name').textContent;

  document.getElementById('co-kpi').innerHTML = `
    <div class="section animate-up" style="width: 100%; flex: 1; padding: 40px;">
      <div class="section-header"><span class="section-title">${label} (가족사별 비교)</span></div>
      <div style="height:500px"><canvas id="comp-chart"></canvas></div>
    </div>`;

  if (charts.comp) charts.comp.destroy();
  charts.comp = new Chart(document.getElementById('comp-chart'), {
    type:'bar',
    data:{
      labels:COMPANIES,
      datasets:[{
        data:vals,
        backgroundColor:COMPANIES.map(co=>COMPANY_THEMES[co].main),
        borderRadius:10,
        barThickness: 40
      }]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false} },
      scales:{ y:{ beginAtZero:true, ticks:{ callback:v=>v.toLocaleString()+unit } } }
    }
  });
  
  // 테이블 명세 추가
  const headers = ['가족사', label];
  document.getElementById('tbl-wrap').innerHTML = `<table class="dt"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>` + 
    COMPANIES.map((co, i)=>`<tr><td>${co}</td><td>${fmt(vals[i])}${unit}</td></tr>`).join('') + `</tbody></table>`;
}

function renderBacklogChart() {
  const yd = allData.filter(d=>d.year===currentYear);
  const vals = COMPANIES.map(co => {
    const r = yd.filter(d=>d.co===co);
    return Math.max(0, sum(r,'oActual')-sum(r,'rActual'));
  });
  
  const maxVal = Math.max(...vals, 100) * 1.1;
  const tracks = COMPANIES.map(() => maxVal);

  if (charts.backlog) charts.backlog.destroy();
  charts.backlog = new Chart(document.getElementById('backlog-chart'), {
    type:'bar', 
    data:{ 
      labels:COMPANIES, 
      datasets:[
        { label:'Background', data:tracks, backgroundColor:'#F1F0E8', borderRadius:10, barThickness:40, borderSkipped:false, order:2 },
        { label:'실제 잔고', data:vals, backgroundColor:COMPANIES.map(co=>COMPANY_THEMES[co].main), borderRadius:10, barThickness:40, borderSkipped:false, order:1 }
      ] 
    },
    options:{ 
      responsive:true, maintainAspectRatio:false, 
      plugins:{ legend:{display:false}, tooltip:{ filter: (item) => item.datasetIndex === 1 } },
      scales:{ x:{ grid:{display:false}, stacked:true }, y:{ beginAtZero:true, grid:{color:'rgba(0,0,0,.03)'}, ticks:{callback:v=>v.toLocaleString()+'억'}, max: maxVal } }
    }
  });
}

function renderHistoryChart() {
  const years = [...new Set(allData.map(d=>d.year))].sort((a,b)=>a-b).slice(-histRange);
  const oa = years.map(y=>sum(allData.filter(d=>d.year===y), 'oActual'));
  const ra = years.map(y=>sum(allData.filter(d=>d.year===y), 'rActual'));
  if (charts.history) charts.history.destroy();
  charts.history = new Chart(document.getElementById('history-chart'), {
    type:'line', 
    data:{ 
      labels:years.map(y=>y+'년'), 
      datasets:[
        { label:'수주', data:oa, borderColor:'#E8620A', backgroundColor:'#E8620A20', fill:true, tension:.3, borderWidth:4, pointRadius:5 },
        { label:'매출', data:ra, borderColor:'#1A3A8C', backgroundColor:'#1A3A8C20', fill:true, tension:.3, borderWidth:4, pointRadius:5 }
      ] 
    },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{align:'end', labels:{boxWidth:12, font:{weight:700}}}}, scales:{y:{ticks:{callback:v=>v.toLocaleString()+'억'}}} }
  });
}

function renderTrendChart() {
  const yd = allData.filter(d=>d.year===currentYear && d.co===selectedCo).sort((a,b)=>a.month-b.month);
  const months = [1,2,3,4,5,6,7,8,9,10,11,12];
  const vals = months.map(m => { const r=yd.find(d=>d.month===m); return r?r.oActual:0; });
  const theme = COMPANY_THEMES[selectedCo];
  if (charts.trend) charts.trend.destroy();
  charts.trend = new Chart(document.getElementById('trend-chart'), {
    type:'line', 
    data:{ 
      labels:months.map(m=>m+'월'), 
      datasets:[{ label:selectedCo, data:vals, borderColor:theme.main, tension:.3, fill:true, backgroundColor:theme.main+'10', borderWidth:4 }] 
    },
    options:{ responsive:true, maintainAspectRatio:false }
  });
}

function varColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function switchTableMode(mode) {
  tableMode = mode;
  const btnM = document.getElementById('tbl-tab-monthly');
  const btnQ = document.getElementById('tbl-tab-quarterly');
  if (btnM && btnQ) {
    btnM.classList.toggle('on', mode === 'monthly');
    btnQ.classList.toggle('on', mode === 'quarterly');
  }
  renderTable();
}

function renderTable() {
  const yd = allData.filter(d=>d.year===currentYear && d.co===selectedCo).sort((a,b)=>a.month-b.month);
  const wrap = document.getElementById('tbl-wrap');
  if (!wrap) return;

  let tableHtml = `<table class="dt"><thead><tr>
    <th>${tableMode==='monthly'?'기간':'분기'}</th>
    <th>수주 실적</th>
    <th>수주 누계 달성률</th>
    <th>매출 실적</th>
    <th>매출 누계 달성률</th>
  </tr></thead><tbody>`;

  let cumOActual = 0, cumOTarget = 0, cumRActual = 0, cumRTarget = 0;

  if (tableMode === 'monthly') {
    tableHtml += yd.map(d => {
      cumOActual += d.oActual; cumOTarget += d.oTarget;
      cumRActual += d.rActual; cumRTarget += d.rTarget;
      const oRate = cumOTarget > 0 ? Math.round(cumOActual / cumOTarget * 100) : 0;
      const rRate = cumRTarget > 0 ? Math.round(cumRActual / cumRTarget * 100) : 0;
      return `<tr>
        <td>${d.month}월</td>
        <td>${fmt(d.oActual)}억</td>
        <td style="font-weight:700; color:var(--accent)">${oRate}%</td>
        <td>${fmt(d.rActual)}억</td>
        <td style="font-weight:700; color:var(--red)">${rRate}%</td>
      </tr>`;
    }).join('');
  } else {
    // Quarterly
    for (let q = 1; q <= 4; q++) {
      const qMonths = [(q-1)*3+1, (q-1)*3+2, (q-1)*3+3];
      const qRows = yd.filter(d => qMonths.includes(d.month));
      if (qRows.length === 0) continue;

      const qOActual = sum(qRows, 'oActual'), qOTarget = sum(qRows, 'oTarget');
      const qRActual = sum(qRows, 'rActual'), qRTarget = sum(qRows, 'rTarget');
      
      cumOActual += qOActual; cumOTarget += qOTarget;
      cumRActual += qRActual; cumRTarget += qRTarget;
      
      const oRate = cumOTarget > 0 ? Math.round(cumOActual / cumOTarget * 100) : 0;
      const rRate = cumRTarget > 0 ? Math.round(cumRActual / cumRTarget * 100) : 0;

      tableHtml += `<tr>
        <td>${q}분기</td>
        <td>${fmt(qOActual)}억</td>
        <td style="font-weight:700; color:var(--accent)">${oRate}%</td>
        <td>${fmt(qRActual)}억</td>
        <td style="font-weight:700; color:var(--red)">${rRate}%</td>
      </tr>`;
    }
  }

  tableHtml += `</tbody></table>`;
  wrap.innerHTML = tableHtml;
}

function handleFile(e) {
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const wb = XLSX.read(ev.target.result, {type:'array'});
    const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
    allData = raw.map(r=>({
      co: r['회사']||r['company'], year: parseInt(r['연도']||r['year']), month: parseInt(r['월']||r['month']),
      oTarget: parseFloat(r['수주목표']||0), oActual: parseFloat(r['수주실적']||0),
      rTarget: parseFloat(r['매출목표']||0), rActual: parseFloat(r['매출실적']||0)
    }));
    localStorage.setItem('hanmaek_dashboard_data', JSON.stringify(allData));
    initDashboard();
  };
  reader.readAsArrayBuffer(file);
}

function loadSample() {
  const sample = [];
  const startYear = 2017;
  const endYear = 2026;
  const currentMonth = 4; // Data only up to April for 2026

  for (let y = startYear; y <= endYear; y++) {
    COMPANIES.forEach((co) => {
      const gf = 1 + (y - startYear) * 0.1; // 10% annual growth
      
      for (let m = 1; m <= 12; m++) {
        // Target values grow slightly each year
        const baseTarget = 120 * gf;
        // Add some monthly variation
        const monthlyTarget = Math.round(baseTarget * (0.9 + Math.random() * 0.2));
        
        // Actual performance fluctuates around the target
        // For the current year (2026), actuals only exist up to currentMonth (4)
        const isFuture = (y === endYear && m > currentMonth);
        const monthlyActual = isFuture ? 0 : Math.round(monthlyTarget * (0.75 + Math.random() * 0.4));
        const revenueActual = isFuture ? 0 : Math.round(monthlyActual * 0.85);
        
        sample.push({
          co,
          year: y,
          month: m,
          oTarget: monthlyTarget,
          oActual: monthlyActual,
          rTarget: Math.round(monthlyTarget * 0.9),
          rActual: revenueActual
        });
      }
    });
  }
  
  allData = sample;
  localStorage.setItem('hanmaek_dashboard_data', JSON.stringify(allData));
  initDashboard();
}

function applyFilters() { currentYear = parseInt(document.getElementById('year-sel').value); renderAll(); }
function switchHist(n) { histRange = n; document.getElementById('hist-title').textContent = `전체 장기 경영 추이 (${n}개년)`; document.getElementById('hist-tab-5').classList.toggle('on', n === 5); document.getElementById('hist-tab-10').classList.toggle('on', n === 10); renderHistoryChart(); }
