/*
  Disciple's Path script
  Handles all UI interactions, localStorage persistence and simple chart rendering.
  The app stores per‑day state keyed by ISO date (YYYY‑MM‑DD) so that each day
  starts fresh.  Tasks, temptation choices, score and examen notes are saved
  automatically as the user interacts with the interface.
*/

(() => {
  // Utility function: generate a shallow clone of an object (simpler than structuredClone for our data shapes)
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Define possible tasks.  Each task has a description, a category and the virtue it nurtures.
  const possibleTasks = [
    { description: 'Spend 3 minutes in silent prayer', category: 'Prayer', virtue: 'Faith' },
    { description: 'Perform one anonymous act of kindness', category: 'Service', virtue: 'Charity' },
    { description: 'Read today’s Gospel passage aloud', category: 'Scripture', virtue: 'Hope' },
    { description: 'Fast from social media for one hour', category: 'Self‑denial', virtue: 'Temperance' },
    { description: 'Compliment someone sincerely', category: 'Love', virtue: 'Charity' },
    { description: 'Meditate on the meaning of today’s parable', category: 'Reflection', virtue: 'Wisdom' },
    { description: 'Forgive someone who has hurt you', category: 'Forgiveness', virtue: 'Justice' },
    { description: 'Write a prayer of thanksgiving', category: 'Prayer', virtue: 'Faith' },
    { description: 'Listen actively to someone’s struggle', category: 'Listening', virtue: 'Charity' },
    { description: 'Offer a small sacrifice (skip a treat) for someone’s intention', category: 'Sacrifice', virtue: 'Fortitude' },
  ];

  // Define temptation scenarios.  Each scenario contains the text and an array of options.
  const temptationScenarios = [
    {
      text: 'You overhear gossip about a friend.  Do you join in or remain silent?',
      options: [
        { text: 'Join in', virtue: null },
        { text: 'Remain silent', virtue: 'Fortitude' },
      ],
    },
    {
      text: 'You’re tired but you promised to pray.  Do you skip prayer or spend five minutes with God?',
      options: [
        { text: 'Skip prayer', virtue: null },
        { text: 'Pray anyway', virtue: 'Faith' },
      ],
    },
    {
      text: 'A co‑worker takes credit for your work.  Do you react angrily or forgive silently?',
      options: [
        { text: 'React angrily', virtue: null },
        { text: 'Forgive', virtue: 'Charity' },
      ],
    },
    {
      text: 'You see a homeless person.  Do you ignore them or offer a small help?',
      options: [
        { text: 'Ignore', virtue: null },
        { text: 'Help', virtue: 'Justice' },
      ],
    },
  ];

  // Map of virtues to colours for the bar chart.  Colours are pastel tones matching our palette.
  const virtueColours = {
    Faith: '#4c51bf', // indigo
    Hope: '#4299e1', // blue
    Charity: '#48bb78', // green
    Justice: '#ed8936', // orange
    Fortitude: '#9f7aea', // purple
    Temperance: '#f6ad55', // peach
    Wisdom: '#ecc94b', // yellow
  };

  // Document elements
  const tabButtons = {
    today: document.getElementById('tabToday'),
    virtues: document.getElementById('tabVirtues'),
    examen: document.getElementById('tabExamen'),
  };
  const sections = {
    today: document.getElementById('todaySection'),
    virtues: document.getElementById('virtuesSection'),
    examen: document.getElementById('examenSection'),
  };
  const gospelRefInput = document.getElementById('gospelRef');
  const themeInput = document.getElementById('themeInput');
  const generateButton = document.getElementById('generateTasks');
  const tasksContainer = document.getElementById('tasksContainer');
  const scoreDisplay = document.getElementById('scoreDisplay');
  const temptationContainer = document.getElementById('temptationContainer');
  const virtueCanvas = document.getElementById('virtueChart');
  const examenNotes = document.getElementById('examenNotes');
  const saveExamenButton = document.getElementById('saveExamen');
  const examenStatus = document.getElementById('examenStatus');

  // The date key we use to store state for a particular day.
  const todayKey = new Date().toISOString().slice(0, 10);

  // Load state from localStorage for the current day, or return null.
  function loadState() {
    const raw = localStorage.getItem('disciplesPath-state-' + todayKey);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error('Failed to parse saved state', e);
      return null;
    }
  }

  // Save state to localStorage.
  function saveState() {
    localStorage.setItem('disciplesPath-state-' + todayKey, JSON.stringify(state));
  }

  // Default state structure.  When tasks and temptation are generated, this structure is filled in.
  let state = {
    date: todayKey,
    gospelRef: '',
    theme: '',
    tasks: [], // each { description, category, virtue, done, hidden }
    temptation: { index: null, choice: null },
    examen: '',
    virtues: {}, // aggregated virtue counts
    points: 0,
  };

  // Create random integer in range [0, n)
  function randomIndex(n) {
    return Math.floor(Math.random() * n);
  }

  // Shuffle an array (Fisher–Yates).
  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Generate new tasks and temptation for today.
  function generateDailyContent() {
    // Copy tasks to avoid mutation.
    const tasksShuffled = shuffle(possibleTasks);
    const selectedTasks = tasksShuffled.slice(0, 5).map((t) => ({ ...t, done: false, hidden: false }));
    state.tasks = selectedTasks;
    // Randomly pick a temptation scenario.
    const idx = randomIndex(temptationScenarios.length);
    state.temptation.index = idx;
    state.temptation.choice = null;
    // Reset virtues and points.
    state.virtues = {};
    state.points = 0;
    updateVirtueTotals();
    updateScore();
    renderTasks();
    renderTemptation();
  }

  // Render tasks list.
  function renderTasks() {
    tasksContainer.innerHTML = '';
    state.tasks.forEach((task, taskIndex) => {
      const taskElem = document.createElement('div');
      taskElem.className = 'task';
      // Header with description and category label.
      const header = document.createElement('div');
      header.className = 'task-header';
      const title = document.createElement('h4');
      title.textContent = task.description;
      header.appendChild(title);
      const categoryBadge = document.createElement('span');
      categoryBadge.textContent = task.category;
      categoryBadge.style.backgroundColor = '#bee3f8';
      categoryBadge.style.color = '#2c5282';
      categoryBadge.style.padding = '0.25rem 0.5rem';
      categoryBadge.style.borderRadius = '4px';
      categoryBadge.style.fontSize = '0.75rem';
      header.appendChild(categoryBadge);
      taskElem.appendChild(header);
      // Controls: done checkbox and hidden checkbox.
      const controls = document.createElement('div');
      controls.className = 'task-controls';
      // Done checkbox
      const doneLabel = document.createElement('label');
      doneLabel.style.display = 'flex';
      doneLabel.style.alignItems = 'center';
      doneLabel.style.gap = '0.25rem';
      const doneCheckbox = document.createElement('input');
      doneCheckbox.type = 'checkbox';
      doneCheckbox.checked = task.done;
      doneCheckbox.addEventListener('change', () => {
        state.tasks[taskIndex].done = doneCheckbox.checked;
        updateScore();
        saveState();
      });
      doneLabel.appendChild(doneCheckbox);
      const doneText = document.createElement('span');
      doneText.textContent = 'Completed';
      doneLabel.appendChild(doneText);
      controls.appendChild(doneLabel);
      // Hidden toggle
      const hiddenLabel = document.createElement('label');
      hiddenLabel.style.display = 'flex';
      hiddenLabel.style.alignItems = 'center';
      hiddenLabel.style.gap = '0.25rem';
      const hiddenCheckbox = document.createElement('input');
      hiddenCheckbox.type = 'checkbox';
      hiddenCheckbox.checked = task.hidden;
      hiddenCheckbox.addEventListener('change', () => {
        state.tasks[taskIndex].hidden = hiddenCheckbox.checked;
        updateScore();
        saveState();
      });
      hiddenLabel.appendChild(hiddenCheckbox);
      const hiddenText = document.createElement('span');
      hiddenText.textContent = 'Hidden act';
      hiddenLabel.appendChild(hiddenText);
      controls.appendChild(hiddenLabel);
      taskElem.appendChild(controls);
      tasksContainer.appendChild(taskElem);
    });
    // If no tasks yet, show a message.
    if (state.tasks.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'No tasks yet.  Fill in the Gospel reference and theme, then click Generate Tasks to begin.';
      tasksContainer.appendChild(empty);
    }
  }

  // Render temptation scenario and options.
  function renderTemptation() {
    temptationContainer.innerHTML = '';
    if (state.temptation.index === null) {
      const info = document.createElement('p');
      info.textContent = 'Generate tasks to receive your temptation encounter.';
      temptationContainer.appendChild(info);
      return;
    }
    const scenario = temptationScenarios[state.temptation.index];
    const scenarioText = document.createElement('p');
    scenarioText.textContent = scenario.text;
    temptationContainer.appendChild(scenarioText);
    scenario.options.forEach((opt, optIndex) => {
      const optButton = document.createElement('button');
      optButton.className = 'option-button';
      optButton.textContent = opt.text;
      optButton.disabled = state.temptation.choice !== null;
      optButton.addEventListener('click', () => {
        if (state.temptation.choice !== null) return;
        state.temptation.choice = optIndex;
        // If there is a virtue associated, add a bonus point and increment that virtue.
        if (opt.virtue) {
          state.virtues[opt.virtue] = (state.virtues[opt.virtue] || 0) + 1;
          state.points += 1;
        }
        renderTemptation();
        updateScore();
        updateVirtueChart();
        saveState();
      });
      temptationContainer.appendChild(optButton);
    });
    // If a choice has been made, show a summary.
    if (state.temptation.choice !== null) {
      const result = document.createElement('p');
      result.style.marginTop = '0.5rem';
      result.style.fontStyle = 'italic';
      const chosen = scenario.options[state.temptation.choice];
      result.textContent = `You chose: ${chosen.text}.`;
      temptationContainer.appendChild(result);
    }
  }

  // Update the virtue totals based on current tasks and temptation choice.
  function updateVirtueTotals() {
    const totals = {};
    // Include existing totals from state to preserve temptation additions.
    Object.keys(state.virtues || {}).forEach((v) => {
      totals[v] = state.virtues[v];
    });
    // Add for completed tasks.
    state.tasks.forEach((task) => {
      if (task.done) {
        totals[task.virtue] = (totals[task.virtue] || 0) + 1;
        if (task.hidden) {
          // Hidden acts add an extra half point to the same virtue.
          totals[task.virtue] += 0.5;
        }
      }
    });
    state.virtues = totals;
  }

  // Compute overall score.  Each completed task = 1 point, hidden tasks add +0.5.  Temptation success adds 1.
  function updateScore() {
    let points = 0;
    state.tasks.forEach((task) => {
      if (task.done) {
        points += 1;
        if (task.hidden) points += 0.5;
      }
    });
    // Count virtue points added by temptation.
    const virtueAdditions = state.virtues || {};
    Object.keys(virtueAdditions).forEach((v) => {
      // Skip tasks contributions (they will double count) by subtracting them after computing tasks.  So we only add virtue bonuses beyond tasks (from temptation).  We added them in updateVirtueTotals, but because tasks also contribute to state.virtues, we need to compute separately.
    });
    // Add 1 point for each positive temptation outcome (virtue added due to temptation).
    if (state.temptation.choice !== null) {
      const selected = temptationScenarios[state.temptation.index].options[state.temptation.choice];
      if (selected.virtue) {
        points += 1;
      }
    }
    state.points = points;
    updateVirtueTotals();
    scoreDisplay.textContent = `Points today: ${state.points.toFixed(1)}`;
    updateVirtueChart();
    saveState();
  }

  // Draw a simple bar chart of virtues on the canvas.
  function updateVirtueChart() {
    // Compute totals from state.virtues.
    const ctx = virtueCanvas.getContext('2d');
    const virtues = Object.keys(virtueColours);
    const values = virtues.map((v) => (state.virtues[v] || 0));
    const maxVal = Math.max(1, ...values);
    // Clear canvas
    ctx.clearRect(0, 0, virtueCanvas.width, virtueCanvas.height);
    // Chart dimensions
    const padding = 40;
    const chartWidth = virtueCanvas.width - padding * 2;
    const chartHeight = virtueCanvas.height - padding * 2;
    const barWidth = chartWidth / virtues.length;
    // Draw axes
    ctx.strokeStyle = '#2d3748';
    ctx.lineWidth = 1;
    // Y axis
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, padding + chartHeight);
    ctx.lineTo(padding + chartWidth, padding + chartHeight);
    ctx.stroke();
    // Bars
    virtues.forEach((virtue, i) => {
      const x = padding + i * barWidth + barWidth * 0.1;
      const barInnerWidth = barWidth * 0.8;
      const value = values[i];
      const barHeight = (value / maxVal) * (chartHeight - 20);
      const y = padding + chartHeight - barHeight;
      ctx.fillStyle = virtueColours[virtue] || '#68d391';
      ctx.fillRect(x, y, barInnerWidth, barHeight);
      // Label
      ctx.fillStyle = '#2d3748';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(virtue, x + barInnerWidth / 2, padding + chartHeight + 12);
      ctx.fillText(value % 1 === 0 ? value : value.toFixed(1), x + barInnerWidth / 2, y - 4);
    });
    // Chart title
    ctx.fillStyle = '#2d3748';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Virtue points', padding, padding - 10);
  }

  // Tab switching
  function showTab(name) {
    ['today', 'virtues', 'examen'].forEach((tab) => {
      const isActive = tab === name;
      sections[tab].classList.toggle('hidden', !isActive);
      tabButtons[tab].classList.toggle('active', isActive);
    });
    if (name === 'virtues') {
      updateVirtueChart();
    }
  }

  // Save examen notes on click
  saveExamenButton.addEventListener('click', () => {
    state.examen = examenNotes.value.trim();
    saveState();
    examenStatus.textContent = 'Examen saved.  Your notes are stored locally on this device.';
    setTimeout(() => (examenStatus.textContent = ''), 3000);
  });

  // Hook up tab buttons
  tabButtons.today.addEventListener('click', () => showTab('today'));
  tabButtons.virtues.addEventListener('click', () => showTab('virtues'));
  tabButtons.examen.addEventListener('click', () => showTab('examen'));

  // When generate button clicked
  generateButton.addEventListener('click', () => {
    const ref = gospelRefInput.value.trim();
    if (!ref) {
      alert('Please enter the Gospel reference before generating tasks.');
      return;
    }
    state.gospelRef = ref;
    state.theme = themeInput.value.trim();
    generateDailyContent();
    saveState();
  });

  // On page load: load saved state if any
  function init() {
    const saved = loadState();
    if (saved && saved.date === todayKey) {
      state = { ...state, ...saved };
      // Populate input fields
      gospelRefInput.value = state.gospelRef;
      themeInput.value = state.theme;
      examenNotes.value = state.examen || '';
      renderTasks();
      renderTemptation();
      updateScore();
      updateVirtueChart();
    } else {
      renderTasks();
      renderTemptation();
      updateVirtueChart();
    }
  }

  init();
})();