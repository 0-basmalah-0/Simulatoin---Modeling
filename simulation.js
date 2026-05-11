class Customer {
  constructor(id, arrivalTime, serviceType, duration) {
    this.id             = id;
    this.arrivalTime    = arrivalTime;
    this.serviceType    = serviceType;
    this.duration       = duration;
    this.startTime      = 0;           
    this.endTime        = 0;            
    this.waitTime       = 0;           
    this.assignedServer = '';           
  }
}

class CallCenterSim {
  constructor() {
    this.serviceNames = ['New', 'Delete', 'Deposit', 'Withdraw', 'Transfer'];
    this.serviceTimes = [1, 2, 3, 4, 5];
    this.serverFreeTimes = []; // Dynamic array for N servers
  }

  getRandom() { return Math.floor(Math.random() * 1000); }

  getServiceIndex(rn) {
    if (rn <=  99) return 0;
    if (rn <= 249) return 1;
    if (rn <= 449) return 2;
    if (rn <= 799) return 3;
    return 4;
  }

  getInterArrival(rn) {
    if (rn < 200) return 0;
    if (rn < 400) return 1;
    if (rn < 600) return 2;
    if (rn < 800) return 3;
    return 4;
  }

  // Get index of the server that becomes free earliest
  pickServer() {
    let minIdx = 0;
    let minTime = this.serverFreeTimes[0];
    for (let i = 1; i < this.serverFreeTimes.length; i++) {
      if (this.serverFreeTimes[i] < minTime) {
        minTime = this.serverFreeTimes[i];
        minIdx = i;
      }
    }
    return minIdx;
  }

  simulate(numCustomers, numServers) {
    // Initialize N servers to be free at time 0
    this.serverFreeTimes = new Array(numServers).fill(0);

    const customers = [];
    let clock = 0; 

    for (let i = 1; i <= numCustomers; i++) {
      clock += this.getInterArrival(this.getRandom());

      const idx         = this.getServiceIndex(this.getRandom());
      const serviceType = this.serviceNames[idx];
      const duration    = this.serviceTimes[idx];

      const c = new Customer(i, clock, serviceType, duration);

      const serverIdx     = this.pickServer();
      c.assignedServer    = `Server ${serverIdx + 1}`;
      const serverFreeAt  = this.serverFreeTimes[serverIdx];

      c.startTime = Math.max(clock, serverFreeAt);
      c.waitTime  = c.startTime - clock;
      c.endTime   = c.startTime + duration;

      this.serverFreeTimes[serverIdx] = c.endTime;

      customers.push(c);
    }

    return customers;
  }
}

class StatsEngine {
  constructor(customers, numServers) {
    this.customers = customers;
    this.numServers = numServers;
  }

  getQueueEvolution() {
    const events = [];
    this.customers.forEach(c => {
      if (c.waitTime > 0) {
        events.push({ t: c.arrivalTime, diff: 1 });  
        events.push({ t: c.startTime, diff: -1 });   
      }
    });
    
    events.sort((a, b) => a.t - b.t || a.diff - b.diff);

    let currentQ = 0;
    const chartData = [{ x: 0, y: 0 }];
    
    events.forEach(e => {
      currentQ += e.diff;
      chartData.push({ x: e.t, y: currentQ });
    });

    return chartData;
  }

  getServerUtilization() {
    if (this.customers.length === 0) return { labels: [], values: [] };
    
    const totalSimTime = Math.max(...this.customers.map(c => c.endTime));
    
    const labels = [];
    const values = [];

    for (let i = 1; i <= this.numServers; i++) {
      const serverName = `Server ${i}`;
      const sTime = this.customers
        .filter(c => c.assignedServer === serverName)
        .reduce((sum, c) => sum + c.duration, 0);
      
      const idleTime = Math.max(0, totalSimTime - sTime);

      labels.push(`${serverName} (Busy)`, `${serverName} (Idle)`);
      values.push(sTime, idleTime);
    }

    return { labels, values };
  }
}

function formatTime(minutes) {
  const totalMin = 8 * 60 + minutes;
  let h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function computeMaxQueue(customers) {
  const events = [];
  for (const c of customers) {
    if (c.waitTime > 0) {
      events.push({ t: c.arrivalTime, d: +1 }); 
      events.push({ t: c.startTime,   d: -1 }); 
    }
  }
  events.sort((a, b) => a.t - b.t);
  let cur = 0, max = 0;
  for (const e of events) {
    cur += e.d;
    if (cur > max) max = cur;
  }
  return max;
}