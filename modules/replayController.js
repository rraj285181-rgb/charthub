    // --- Bar Replay (Revise / Backtest Simulator) Engine ---
    function initReplayController() {
      const btnToggle = document.getElementById('btnReplayToggle');
      const tb = document.getElementById('replayToolbar');
      const btnJump = document.getElementById('btnReplayJump');
      const btnPlay = document.getElementById('btnReplayPlay');
      const btnStepFwd = document.getElementById('btnReplayStepForward');
      const btnStepBack = document.getElementById('btnReplayStepBack');
      const btnApplyDate = document.getElementById('btnReplayApplyDate');
      const dateInput = document.getElementById('replayDateInput');
      const speedSelect = document.getElementById('replaySpeedSelect');
      const btnExit = document.getElementById('btnReplayExit');
      const btnReplayBuy = document.getElementById('btnReplayBuy');
      const btnReplaySell = document.getElementById('btnReplaySell');
      app.replay.positions = app.replay.positions || [];
      app.replay.paperClosedPnl = app.replay.paperClosedPnl || 0;
      const updateReplayTradeUI = () => {};
      window.updateReplayTradeUI = updateReplayTradeUI;
      const enterReplaySide = (side) => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const vis = ch && ch.getActiveCandles ? ch.getActiveCandles() : [];
        if (!vis.length) return;
        const cur = vis[vis.length - 1][4];
        const qty = Math.max(0.001, parseFloat(document.getElementById('qtQtyInput')?.value) || 1);
        const br = typeof window.__resolveDirectionalBrackets === 'function'
          ? window.__resolveDirectionalBrackets(side, cur, null, null, ch, true)
          : { sl: null, tp: null };
        app.replay.positions = app.replay.positions || [];
        app.replay.positions.push({ sym: ch.symbol, side, qty, entry: cur, sl: br.sl, tp: br.tp });
        if (typeof showBrokerToast === 'function') {
          showBrokerToast(`Replay ${side} ${qty} ${formatDisplaySymbol(ch.symbol)} @ ${formatPrice(cur, ch.symbol)}`);
        }
        if (ch) ch.render();
      };
      window.__enterReplaySide = enterReplaySide;
      if (btnReplayBuy) btnReplayBuy.addEventListener('click', () => enterReplaySide('LONG'));
      if (btnReplaySell) btnReplaySell.addEventListener('click', () => enterReplaySide('SHORT'));

      if (!btnToggle || !tb) return;

      btnToggle.addEventListener('click', () => {
        if (!app.replay.active) {
          openReplay();
        } else {
          closeReplay();
        }
      });

      if (btnExit) btnExit.addEventListener('click', closeReplay);

      if (btnJump) {
        btnJump.addEventListener('click', () => {
          app.replay.isSelectingCut = !app.replay.isSelectingCut;
          btnJump.classList.toggle('active', app.replay.isSelectingCut);
          btnJump.title = app.replay.isSelectingCut ? 'Click on any candle...' : 'Cut / Jump to Bar: Click on any candle to start replay';
          app.charts.forEach(ch => ch.render());
        });
      }

      if (btnPlay) {
        btnPlay.addEventListener('click', toggleReplayPlay);
      }

      if (btnStepFwd) {
        btnStepFwd.addEventListener('click', () => {
          pauseReplay();
          stepReplayForward();
        });
      }

      if (btnStepBack) {
        btnStepBack.addEventListener('click', () => {
          pauseReplay();
          stepReplayBackward();
        });
      }

      if (btnApplyDate && dateInput) {
        const applyDate = () => {
          if (dateInput.value) {
            const ts = datetimeLocalStringToTs(dateInput.value);
            if (ts) {
              const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
              const c = activeChart ? activeChart.candles : [];
              if (c.length > 0) {
                // Find nearest candle in active chart <= ts
                let nearestTs = c[0][0];
                for (let i = 0; i < c.length; i++) {
                  if (c[i][0] <= ts) {
                    nearestTs = c[i][0];
                  } else {
                    break;
                  }
                }
                setReplayTimestamp(nearestTs);
              } else {
                setReplayTimestamp(ts);
              }
            }
          }
        };

        btnApplyDate.addEventListener('click', applyDate);
        dateInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') applyDate();
        });
      }

      if (speedSelect) {
        speedSelect.addEventListener('change', (e) => {
          app.replay.speed = parseInt(e.target.value, 10) || 1000;
          if (app.replay.isPlaying) {
            clearInterval(app.replay.timer);
            app.replay.timer = setInterval(stepReplayForward, app.replay.speed);
          }
        });
      }

      // Spacebar for play/pause, Arrow keys for step
      window.addEventListener('keydown', (e) => {
        if (!app.replay.active) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;

        if (e.code === 'Space') {
          e.preventDefault();
          toggleReplayPlay();
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          pauseReplay();
          stepReplayForward();
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          pauseReplay();
          stepReplayBackward();
        } else if (e.code === 'Escape') {
          if (app.replay.isSelectingCut) {
            app.replay.isSelectingCut = false;
            if (btnJump) btnJump.classList.remove('active');
            const txt = document.getElementById('replayJumpText');
            if (txt) txt.textContent = 'Jump to Bar';
            app.charts.forEach(ch => ch.render());
          }
        }
      });

      initReplayToolbarDrag();
    }

    function openReplay() {
      const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
      if (!activeChart || !activeChart.candles || activeChart.candles.length === 0) {
        alert('Please load data or select a crypto asset first to start Bar Replay.');
        return;
      }

      app.replay.active = true;
      document.getElementById('btnReplayToggle').classList.add('active');
      const tb = document.getElementById('replayToolbar');
      if (tb) tb.style.display = 'flex';

      const c = activeChart.candles;
      const minTs = c[0][0];
      const maxTs = c[c.length - 1][0];

      // If currentTs is not set OR belongs to a different dataset/outside [minTs, maxTs]
      if (!app.replay.currentTs || app.replay.currentTs < minTs || app.replay.currentTs >= maxTs) {
        // Cut at 50% of the active dataset so future 50% bars on right are immediately hidden!
        const defaultCutIdx = Math.max(0, Math.floor(c.length * 0.5));
        app.replay.currentTs = c[defaultCutIdx][0];
      }

      updateReplayUI();
      if (typeof seedReplayAlertBaseline === 'function') seedReplayAlertBaseline();
      app.charts.forEach(ch => {
        ch.scrollOffset = 0;
        ch.scrollAccum = 0;
        ch.render();
      });
    }

    function closeReplay() {
      pauseReplay();
      app.replay.active = false;
      app.replay.isSelectingCut = false;
      app.replay.positions = [];
      window.__paperConfirmCloseIdx = -1;
      window.__paperConfirmReverseIdx = -1;
      window.__paperPendingEdit = null;
      const btnToggle = document.getElementById('btnReplayToggle');
      if (btnToggle) btnToggle.classList.remove('active');
      const tb = document.getElementById('replayToolbar');
      if (tb) tb.style.display = 'none';

      const btnJump = document.getElementById('btnReplayJump');
      if (btnJump) btnJump.classList.remove('active');
      const txt = document.getElementById('replayJumpText');
      if (txt) txt.textContent = 'Jump to Bar';

      if (typeof seedReplayAlertBaseline === 'function') seedReplayAlertBaseline();
      app.charts.forEach(ch => ch.render());
    }

    function setReplayTimestamp(ts) {
      pauseReplay();
      app.replay.currentTs = ts;
      app.replay.isSelectingCut = false;
      const btnJump = document.getElementById('btnReplayJump');
      if (btnJump) btnJump.classList.remove('active');
      const txt = document.getElementById('replayJumpText');
      if (txt) txt.textContent = 'Jump to Bar';

      updateReplayUI();
      if (typeof seedReplayAlertBaseline === 'function') seedReplayAlertBaseline();
      app.charts.forEach(ch => {
        ch.scrollOffset = 0;
        ch.scrollAccum = 0;
        ch.render();
      });
    }

    function toggleReplayPlay() {
      if (app.replay.isPlaying) {
        pauseReplay();
      } else {
        playReplay();
      }
    }

    function playReplay() {
      if (app.replay.isPlaying) return;
      app.replay.isPlaying = true;
      updatePlayButtonUI(true);

      if (app.replay.timer) clearInterval(app.replay.timer);
      app.replay.timer = setInterval(stepReplayForward, app.replay.speed);
    }

    function pauseReplay() {
      app.replay.isPlaying = false;
      updatePlayButtonUI(false);
      if (app.replay.timer) {
        clearInterval(app.replay.timer);
        app.replay.timer = null;
      }
    }

    function updatePlayButtonUI(isPlaying) {
      const btnPlay = document.getElementById('btnReplayPlay');
      if (!btnPlay) return;
      const iconPlay = btnPlay.querySelector('.icon-play');
      const iconPause = btnPlay.querySelector('.icon-pause');
      const pulseDot = document.getElementById('replayPulseDot');

      if (isPlaying) {
        btnPlay.classList.add('is-playing');
        if (iconPlay) iconPlay.style.display = 'none';
        if (iconPause) iconPause.style.display = 'inline';
        if (pulseDot) pulseDot.style.display = 'inline-block';
      } else {
        btnPlay.classList.remove('is-playing');
        if (iconPlay) iconPlay.style.display = 'inline';
        if (iconPause) iconPause.style.display = 'none';
        if (pulseDot) pulseDot.style.display = 'none';
      }
    }

    function stepReplayForward() {
      if (!app.replay.active) return;
      const current = app.replay.currentTs || 0;
      const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
      const candles = (activeChart && activeChart.candles) || [];

      let nextIdx = -1;
      for (let i = 0; i < candles.length; i++) {
        if (candles[i][0] > current) {
          nextIdx = i;
          break;
        }
      }

      if (nextIdx >= 0) {
        const nextCandle = candles[nextIdx];
        const prevCandle = nextIdx > 0 ? candles[nextIdx - 1] : null;
        app.replay.currentTs = nextCandle[0];
        updateReplayUI();
        if (Array.isArray(app.replay.positions) && app.replay.positions.length > 0 && activeChart && activeChart.symbol) {
          const hi = nextCandle[2], lo = nextCandle[3];
          for (let pi = app.replay.positions.length - 1; pi >= 0; pi--) {
            const rp = app.replay.positions[pi];
            if (rp.sym !== activeChart.symbol) continue;
            const isLong = rp.side === 'LONG';
            let hitPrice = null, reason = '';
            if (rp.sl && ((isLong && lo <= rp.sl) || (!isLong && hi >= rp.sl))) { hitPrice = rp.sl; reason = 'SL Hit'; }
            else if (rp.tp && ((isLong && hi >= rp.tp) || (!isLong && lo <= rp.tp))) { hitPrice = rp.tp; reason = 'TP Hit'; }
            if (hitPrice !== null) {
              const pnl = isLong ? (hitPrice - rp.entry) * rp.qty : (rp.entry - hitPrice) * rp.qty;
              app.replay.paperClosedPnl = (app.replay.paperClosedPnl || 0) + pnl;
              if (typeof window.__recordAccountTrade === 'function') window.__recordAccountTrade(true, rp, hitPrice, reason);
              app.replay.positions.splice(pi, 1);
              if (typeof showBrokerToast === 'function') showBrokerToast(`Replay ${reason}: ${rp.side} (${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)})`);
            }
          }
        }
        if (typeof evaluateAlertsForSymbol === 'function' && activeChart && activeChart.symbol) {
          evaluateAlertsForSymbol(activeChart.symbol, nextCandle, true, prevCandle ? prevCandle[4] : null, true);
        }
        app.charts.forEach(ch => ch.render());
      } else {
        pauseReplay();
      }
    }

    function stepReplayBackward() {
      if (!app.replay.active) return;
      const current = app.replay.currentTs || 0;
      const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
      const candles = (activeChart && activeChart.candles) || [];

      let prevTs = null;
      for (let i = candles.length - 1; i >= 0; i--) {
        if (candles[i][0] < current) {
          prevTs = candles[i][0];
          break;
        }
      }

      if (prevTs) {
        app.replay.currentTs = prevTs;
        updateReplayUI();
        if (typeof seedReplayAlertBaseline === 'function') seedReplayAlertBaseline();
        app.charts.forEach(ch => ch.render());
      }
    }

    function updateReplayUI() {
      const ts = app.replay.currentTs;
      if (typeof window.updateReplayTradeUI === 'function') window.updateReplayTradeUI();
      const timeText = document.getElementById('replayTimeText');
      if (timeText) {
        timeText.textContent = formatReplayDisplay(ts);
      }

      const dateInput = document.getElementById('replayDateInput');
      if (dateInput && ts) {
        dateInput.value = tsToDatetimeLocalString(ts);
      }
    }

    function tsToDatetimeLocalString(ts) {
      if (!ts) return '';
      const d = new Date(ts * 1000);
      const pad = n => String(n).padStart(2, '0');
      const YYYY = d.getUTCFullYear();
      const MM = pad(d.getUTCMonth() + 1);
      const DD = pad(d.getUTCDate());
      const hh = pad(d.getUTCHours());
      const mm = pad(d.getUTCMinutes());
      return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
    }

    function datetimeLocalStringToTs(str) {
      if (!str) return null;
      const d = new Date(str + ':00Z');
      if (isNaN(d.getTime())) {
        const dLocal = new Date(str);
        return isNaN(dLocal.getTime()) ? null : Math.floor(dLocal.getTime() / 1000);
      }
      return Math.floor(d.getTime() / 1000);
    }

    function formatReplayDisplay(ts) {
      if (!ts) return '-- : --';
      const tz = app.timezone || 'UTC';
      const { month, day, year, hours, mins } = formatTimestampParts(ts, tz);
      return `${day} ${month} ${year}  ${hours}:${mins} ${getTimezoneShortLabel(tz)}`;
    }

    function initReplayToolbarDrag() {
      const tb = document.getElementById('replayToolbar');
      if (!tb) return;
      const handle = tb.querySelector('.replay-handle');
      if (!handle) return;

      let isDragging = false;
      let startX = 0, startY = 0;
      let initialLeft = 0, initialTop = 0;

      handle.addEventListener('mousedown', (e) => {
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        const rect = tb.getBoundingClientRect();
        initialLeft = rect.left;
        initialTop = rect.top;
        tb.style.bottom = 'auto';
        tb.style.transform = 'none';
        tb.style.left = initialLeft + 'px';
        tb.style.top = initialTop + 'px';
        document.body.style.userSelect = 'none';
      });

      window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        tb.style.left = Math.max(10, Math.min(window.innerWidth - tb.offsetWidth - 10, initialLeft + dx)) + 'px';
        tb.style.top = Math.max(50, Math.min(window.innerHeight - tb.offsetHeight - 10, initialTop + dy)) + 'px';
      });

      window.addEventListener('mouseup', () => {
        if (isDragging) {
          isDragging = false;
          document.body.style.userSelect = '';
        }
      });
    }

