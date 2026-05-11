let waitChartInst = null;
let utilChartInst = null;
let queueChartInst = null;
let serverTimeUtilChartInst = null;

// Function to generate distinct colors for N servers dynamically
const generateColor = (index, alpha = 1) => {
  const hue = (index * 137.5) % 360; 
  return `hsla(${hue}, 70%, 45%, ${alpha})`;
};

function renderStats(customers, numServers) {
  const n       = customers.length;
  const totWait = customers.reduce((s, c) => s + c.waitTime, 0);
  const avgWait = (n > 0 ? (totWait / n).toFixed(2) : 0);
  const maxWait = customers.length ? Math.max(...customers.map(c => c.waitTime)) : 0;
  const maxQ    = computeMaxQueue(customers);

  const badgesContainer = document.getElementById('serverBadges');
  badgesContainer.innerHTML = '';
  badgesContainer.style.display = 'flex';

  let statsGridHtml = `
    <div class="stat-card accent-blue">
      <div class="stat-label">Total Customers</div>
      <div class="stat-value">${n}</div>
      <div class="stat-sub">simulated calls</div>
    </div>
    <div class="stat-card accent-green">
      <div class="stat-label">Avg Waiting Time</div>
      <div class="stat-value">${avgWait}</div>
      <div class="stat-sub">minutes per customer</div>
    </div>
    <div class="stat-card accent-red">
      <div class="stat-label">Max Wait Time</div>
      <div class="stat-value">${maxWait}</div>
      <div class="stat-sub">minutes (single customer)</div>
    </div>
    <div class="stat-card accent-amber">
      <div class="stat-label">Max Queue Length</div>
      <div class="stat-value">${maxQ}</div>
      <div class="stat-sub">concurrent waiting</div>
    </div>
  `;

  for (let i = 1; i <= numServers; i++) {
    const sCount = customers.filter(c => c.assignedServer === `Server ${i}`).length;
    const pct = n > 0 ? ((sCount/n)*100).toFixed(1) : 0;
    
    const color = generateColor(i);
    const bgColor = generateColor(i, 0.15);

    badgesContainer.innerHTML += `
      <span class="server-badge" style="background:${bgColor}; color:${color};">
        <span class="server-dot"></span>
        Server ${i} &mdash; <span>${sCount}</span> calls
      </span>
    `;

    statsGridHtml += `
      <div class="stat-card" style="border-left: 3px solid ${color};">
        <div class="stat-label">Server ${i} Calls</div>
        <div class="stat-value">${sCount}</div>
        <div class="stat-sub">${pct}% of load</div>
      </div>
    `;
  }

  document.getElementById('statsGrid').innerHTML = statsGridHtml;
}

function renderTable(customers) {
  document.getElementById('simTableBody').innerHTML = customers.map(c => {
    let waitClass = 'wait-0';
    if      (c.waitTime >= 5) waitClass = 'wait-hi';
    else if (c.waitTime >= 1) waitClass = 'wait-lo';

    const srvNum = parseInt(c.assignedServer.replace('Server ', ''));
    const color = generateColor(srvNum);
    const bgColor = generateColor(srvNum, 0.15);

    return `
      <tr>
        <td style="font-weight:600;color:var(--neutral-600);">${c.id}</td>
        <td>${formatTime(c.arrivalTime)}</td>
        <td><span class="svc-pill svc-${c.serviceType}">${c.serviceType}</span></td>
        <td>${c.duration} min</td>
        <td>${formatTime(c.startTime)}</td>
        <td>${formatTime(c.endTime)}</td>
        <td class="${waitClass}">${c.waitTime}</td>
        <td><span class="srv-badge" style="background:${bgColor}; color:${color};">${c.assignedServer}</span></td>
      </tr>
    `;
  }).join('');
}

function renderCharts(customers, numServers) {
  if (waitChartInst) waitChartInst.destroy();
  if (utilChartInst) utilChartInst.destroy();
  if (queueChartInst) queueChartInst.destroy();
  if (serverTimeUtilChartInst) serverTimeUtilChartInst.destroy();

  const engine = new StatsEngine(customers, numServers);
  const queueData = engine.getQueueEvolution();
  const utilTimeData = engine.getServerUtilization();

  const labels    = customers.map(c => `#${c.id}`);
  const waits     = customers.map(c => c.waitTime);
  const barColors  = waits.map(w => w === 0 ? 'rgba(34,197,94,.75)'  : w < 5 ? 'rgba(234,179,8,.75)'  : 'rgba(239,68,68,.75)');
  const barBorders = waits.map(w => w === 0 ? 'rgb(21,128,61)'       : w < 5 ? 'rgb(161,98,7)'        : 'rgb(185,28,28)');

  // Dynamic Pie Chart Data
  const utilLabels = [];
  const utilDataCounts = [];
  const utilBgColors = [];
  const utilBorderColors = [];
  
  const timeUtilBgColors = [];

  for (let i = 1; i <= numServers; i++) {
    utilLabels.push(`Server ${i}`);
    utilDataCounts.push(customers.filter(c => c.assignedServer === `Server ${i}`).length);
    utilBgColors.push(generateColor(i, 0.8));
    utilBorderColors.push(generateColor(i, 1));

    timeUtilBgColors.push(generateColor(i, 0.9)); // Busy
    timeUtilBgColors.push(generateColor(i, 0.25)); // Idle
  }

  waitChartInst = new Chart(document.getElementById('waitChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Wait Time (min)',
        data: waits,
        backgroundColor: barColors,
        borderColor: barBorders,
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${ctx.raw} min wait` } } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 }, color: '#64748b' } },
        y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 }, color: '#64748b' }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  utilChartInst = new Chart(document.getElementById('utilChart'), {
    type: 'pie',
    data: {
      labels: utilLabels,
      datasets: [{
        data: utilDataCounts,
        backgroundColor: utilBgColors,
        borderColor: utilBorderColors,
        borderWidth: 2, hoverOffset: 10,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 12 }, padding: 16 } },
        tooltip: { callbacks: { label: ctx => {
          const t = ctx.dataset.data.reduce((a, b) => a + b, 0);
          return ` ${ctx.raw} calls (${t > 0 ? ((ctx.raw/t)*100).toFixed(1) : 0}%)`;
        }}}
      }
    }
  });

  queueChartInst = new Chart(document.getElementById('queueLineChart'), {
    type: 'line',
    data: {
      datasets: [{
        label: 'People in Queue',
        data: queueData,
        stepped: true,
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        fill: true,
        borderWidth: 2,
        pointRadius: 0 
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { type: 'linear', title: { display: true, text: 'Time (minutes)' }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { stepSize: 1 }, title: { display: true, text: 'Queue Length' } }
      }
    }
  });

  serverTimeUtilChartInst = new Chart(document.getElementById('serverTimeUtilChart'), {
    type: 'doughnut', 
    data: {
      labels: utilTimeData.labels,
      datasets: [{
        data: utilTimeData.values,
        backgroundColor: timeUtilBgColors, 
        borderWidth: 1,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { font: { size: 11 } } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.raw} minutes` } }
      }
    }
  });
}

function handleSimulate() {
  const inputCust = document.getElementById('numCustomers');
  const inputSrv = document.getElementById('numServers');
  const errSpan = document.getElementById('inputError');
  
  const numCust = parseInt(inputCust.value, 10);
  const numSrv = parseInt(inputSrv.value, 10);

  if (!numCust || numCust < 1 || numCust > 200 || !numSrv || numSrv < 1 || numSrv > 50) {
    if(!numCust || numCust < 1 || numCust > 200) inputCust.classList.add('input-error');
    if(!numSrv || numSrv < 1 || numSrv > 50) inputSrv.classList.add('input-error');
    errSpan.classList.add('show');
    return;
  }
  
  inputCust.classList.remove('input-error');
  inputSrv.classList.remove('input-error');
  errSpan.classList.remove('show');

  const btn = document.getElementById('btnSimulate');
  btn.disabled = true;
  document.getElementById('spinner').classList.add('show');

  setTimeout(() => {
    const sim       = new CallCenterSim();
    const customers = sim.simulate(numCust, numSrv);

    renderStats(customers, numSrv);
    renderTable(customers);
    renderCharts(customers, numSrv);

    const section = document.getElementById('resultsSection');
    section.classList.add('visible');
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });

    btn.disabled = false;
    document.getElementById('spinner').classList.remove('show');
  }, 80);
}

// Event Listeners
document.getElementById('numCustomers').addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSimulate();
});
document.getElementById('numServers').addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSimulate();
});
document.getElementById('btnSimulate').addEventListener('click', handleSimulate);