(function () {
  var key = (window.NutriAuth && window.NutriAuth.scopedKey('nutri_profile')) || 'nutri_profile';
  try {
    var raw = localStorage.getItem(key) || localStorage.getItem('nutri_profile');
    if (raw) {
      var p = JSON.parse(raw);
      document.getElementById('sport-tdee-hint').textContent =
        'Your saved maintenance estimate (TDEE) is about ' + p.tdee + ' kcal/day. Training supports the deficit you chose on Track Calories—listen to hunger, energy, and sleep.';
    } else {
      document.getElementById('sport-tdee-hint').textContent =
        'Save a profile on Track Calories to see your TDEE echoed here next time.';
    }
  } catch (e) {
    document.getElementById('sport-tdee-hint').textContent = '';
  }

  var w = 75;
  try {
    var pr = JSON.parse(localStorage.getItem(key) || localStorage.getItem('nutri_profile') || '{}');
    if (pr.weightKg) w = pr.weightKg;
  } catch (e2) {}

  function kcal30(met) {
    return Math.round(met * w * 0.5);
  }

  new Chart(document.getElementById('chart-burn'), {
    type: 'bar',
    data: {
      labels: ['Walking 5 km/h', 'Cycling moderate', 'Swimming light', 'Strength circuit', 'Running 8 km/h'],
      datasets: [{
        label: 'kcal / 30 min',
        data: [kcal30(3.5), kcal30(6), kcal30(6), kcal30(5), kcal30(9.8)],
        backgroundColor: ['#0e904f', '#41f1b6', '#7380ec', '#20c171', '#111e88'],
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'kcal' } },
        x: { ticks: { maxRotation: 45, minRotation: 0, font: { size: 10 } } }
      },
      plugins: { legend: { display: false } }
    }
  });

  new Chart(document.getElementById('chart-hr'), {
    type: 'doughnut',
    data: {
      labels: ['Zone 1–2 (easy)', 'Zone 3 (tempo)', 'Zone 4–5 (hard)'],
      datasets: [{
        data: [45, 35, 20],
        backgroundColor: ['#41f1b6', '#7380ec', '#ff7782'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 12 } }
      }
    }
  });

  var days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var cardioMin = [35, 40, 0, 30, 45, 50, 25];
  new Chart(document.getElementById('chart-weekly'), {
    type: 'bar',
    data: {
      labels: days,
      datasets: [
        {
          label: 'Cardio minutes',
          data: cardioMin,
          backgroundColor: 'rgba(14, 144, 79, 0.55)',
          borderRadius: 6,
          order: 2
        },
        {
          label: '150 min guideline (pace)',
          data: [21.4, 21.4, 21.4, 21.4, 21.4, 21.4, 21.4],
          type: 'line',
          borderColor: '#7380ec',
          borderDash: [6, 4],
          borderWidth: 2,
          pointRadius: 0,
          order: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'Minutes' } },
        x: { grid: { display: false } }
      },
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
    }
  });
})();
