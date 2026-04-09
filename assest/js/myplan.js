(function () {
  var profile = null;
  try {
    var key = (window.NutriAuth && window.NutriAuth.scopedKey('nutri_profile')) || 'nutri_profile';
    var raw = localStorage.getItem(key) || localStorage.getItem('nutri_profile');
    if (raw) profile = JSON.parse(raw);
  } catch (e) {}

  if (!profile || !profile.targetCalories) {
    document.getElementById('empty-plan').style.display = 'block';
    return;
  }

  document.getElementById('empty-plan').style.display = 'none';
  document.getElementById('plan-content').style.display = 'block';
  document.getElementById('stat-target').textContent = profile.targetCalories;
  document.getElementById('stat-tdee').textContent = profile.tdee;
  document.getElementById('stat-bmr').textContent = profile.bmr;

  var T = profile.targetCalories;
  var est = Math.round(T * (0.92 + Math.random() * 0.12));

  new Chart(document.getElementById('chart-balance'), {
    type: 'doughnut',
    data: {
      labels: ['Estimated intake', 'Remaining to target'],
      datasets: [{
        data: [est, Math.max(0, T - est)],
        backgroundColor: ['#7380ec', '#e0e0e0'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
    }
  });

  var pCal = Math.round(T * 0.30);
  var cCal = Math.round(T * 0.40);
  var fCal = Math.round(T * 0.30);
  new Chart(document.getElementById('chart-macros'), {
    type: 'pie',
    data: {
      labels: ['Protein (kcal)', 'Carbs (kcal)', 'Fat (kcal)'],
      datasets: [{
        data: [pCal, cCal, fCal],
        backgroundColor: ['#0e904f', '#41f1b6', '#7380ec'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
    }
  });

  var days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var bars = days.map(function () {
    return Math.round(T * (0.85 + Math.random() * 0.2));
  });
  new Chart(document.getElementById('chart-week'), {
    type: 'bar',
    data: {
      labels: days,
      datasets: [
        {
          label: 'Estimated kcal',
          data: bars,
          backgroundColor: 'rgba(14, 144, 79, 0.55)',
          borderRadius: 6,
          order: 2
        },
        {
          label: 'Daily target',
          data: days.map(function () { return T; }),
          type: 'line',
          borderColor: '#7380ec',
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
          order: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: false, grid: { color: '#eee' } },
        x: { grid: { display: false } }
      },
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
    }
  });
})();
