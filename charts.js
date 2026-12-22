/**
 * charts.js
 * Clean Chart.js analytics wrappers for Annamalai University GPA & OGPA Tracker.
 */
(function (window) {
  'use strict';

  const activeCharts = {};

  function destroyExisting(id) {
    if (activeCharts[id]) {
      activeCharts[id].destroy();
      delete activeCharts[id];
    }
  }

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      isDark,
      textColor: isDark ? '#94a3b8' : '#64748b',
      gridColor: isDark ? '#273142' : '#e2e8f0',
      gpaColor: isDark ? '#fb7185' : '#800020',
      gpaFill: isDark ? 'rgba(251, 113, 133, 0.14)' : 'rgba(128, 0, 32, 0.12)',
      ogpaColor: '#d4af37',
      ogpaFill: 'rgba(212, 175, 55, 0.14)',
      creditsColor: isDark ? 'rgba(45, 212, 191, 0.8)' : 'rgba(13, 148, 136, 0.82)'
    };
  }

  const AUCharts = {
    renderGPALines: function (canvasId, labels, gpas, ogpas) {
      destroyExisting(canvasId);
      const ctx = document.getElementById(canvasId);
      if (!ctx || typeof window.Chart !== 'function') return;

      const t = getThemeColors();
      activeCharts[canvasId] = new window.Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Semester GPA',
              data: gpas,
              borderColor: t.gpaColor,
              backgroundColor: t.gpaFill,
              fill: true,
              borderWidth: 3,
              pointRadius: 4,
              pointHoverRadius: 6,
              tension: 0.25
            },
            {
              label: 'Cumulative OGPA',
              data: ogpas,
              borderColor: t.ogpaColor,
              backgroundColor: t.ogpaFill,
              fill: false,
              borderWidth: 3,
              borderDash: [5, 4],
              pointRadius: 4,
              pointHoverRadius: 6,
              tension: 0.25
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              labels: {
                color: t.textColor,
                font: { family: 'Inter, sans-serif', size: 11, weight: '600' }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: t.textColor, font: { family: 'Inter, sans-serif', size: 11 } }
            },
            y: {
              min: 4,
              max: 10,
              grid: { color: t.gridColor },
              ticks: { color: t.textColor, font: { family: 'Inter, sans-serif', size: 11 } }
            }
          }
        }
      });
    },

    renderCreditBars: function (canvasId, labels, credits) {
      destroyExisting(canvasId);
      const ctx = document.getElementById(canvasId);
      if (!ctx || typeof window.Chart !== 'function') return;

      const t = getThemeColors();
      activeCharts[canvasId] = new window.Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Credit Hours',
              data: credits,
              backgroundColor: t.creditsColor,
              borderRadius: 6,
              maxBarThickness: 42
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: t.textColor, font: { family: 'Inter, sans-serif', size: 11 } }
            },
            y: {
              beginAtZero: true,
              grid: { color: t.gridColor },
              ticks: { color: t.textColor, font: { family: 'Inter, sans-serif', size: 11 } }
            }
          }
        }
      });
    },

    destroyAll: function () {
      Object.keys(activeCharts).forEach(destroyExisting);
    }
  };

  window.AUCharts = AUCharts;
})(window);
