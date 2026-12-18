    // =========================================================
    // STEP 5: PAPER TRADING + LIVE DOM + SOCIAL HUB + TAB SYNC
    // =========================================================
    (function initStep5Controllers() {
      // 1. Multi-Monitor Tab Linking via BroadcastChannel
      const tabChannel = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('cp_tab_sync_v1') : null;
      const syncPalette = ['Off', 'Blue', 'Green', 'Orange'];
      let tabSyncColor = localStorage.getItem('cp_tab_sync_color') || 'Off';
      const btnTabSync = document.getElementById('btnFooterTabSync');
      const updateTabSyncBtn = () => {
        if (!btnTabSync) return;
        btnTabSync.textContent = 'Sync: ' + tabSyncColor;
        btnTabSync.classList.toggle('active', tabSyncColor !== 'Off');
      };
      updateTabSyncBtn();
      if (btnTabSync) btnTabSync.addEventListener('click', () => {
        tabSyncColor = syncPalette[(syncPalette.indexOf(tabSyncColor) + 1) % syncPalette.length];
        localStorage.setItem('cp_tab_sync_color', tabSyncColor);
        updateTabSyncBtn();
      });
      window.__broadcastTabSymbol = (sym) => {
        if (tabChannel && tabSyncColor !== 'Off' && sym) tabChannel.postMessage({ color: tabSyncColor, sym });
      };
      if (tabChannel) {
        tabChannel.onmessage = (ev) => {
          const d = ev.data || {};
          if (tabSyncColor === 'Off' || d.color !== tabSyncColor || !d.sym) return;
          const ch = app.charts[app.activeChartIndex] || app.charts[0];
          if (ch && ch.symbol !== d.sym && typeof loadMarketSymbol === 'function') {
            ch.symbol = d.sym; ch.updateHeaderSymbol(d.sym); loadMarketSymbol(d.sym, ch.timeframe || 15, ch.index);
          }
        };
      }
      // Hook symbol changes on active chart to broadcast automatically
      let lastBroadcastSym = '';
      setInterval(() => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        if (ch && ch.symbol && ch.symbol !== lastBroadcastSym) {
          lastBroadcastSym = ch.symbol;
          window.__broadcastTabSymbol(ch.symbol);
        }
      }, 900);

      // 2. Paper Trading + Live DOM Orderbook Engine
      const PAPER_KEY = 'cp_paper_account_v1';
      const REPLAY_ACC_KEY = 'cp_replay_account_v1';
      let paperState = null;
      try { paperState = JSON.parse(localStorage.getItem(PAPER_KEY) || 'null'); } catch {}
      if (!paperState || typeof paperState !== 'object') {
        paperState = { cash: 100000, realized: 0, positions: [], orders: [], trades: [] };
      }
      if (!Array.isArray(paperState.trades)) paperState.trades = [];
      let replayAccount = null;
      try { replayAccount = JSON.parse(localStorage.getItem(REPLAY_ACC_KEY) || 'null'); } catch {}
      if (!replayAccount || typeof replayAccount !== 'object') {
        replayAccount = { cash: 100000, realized: 0, trades: [] };
      }
      if (!Array.isArray(replayAccount.trades)) replayAccount.trades = [];
      const savePaper = () => { try { localStorage.setItem(PAPER_KEY, JSON.stringify(paperState)); } catch {} };
      const saveReplayAccount = () => { try { localStorage.setItem(REPLAY_ACC_KEY, JSON.stringify(replayAccount)); } catch {} };

      window.__recordAccountTrade = (isReplay, pos, closePrice, reason) => {
        if (!pos) return 0;
        const pnl = pos.side === 'LONG' ? (closePrice - pos.entry) * pos.qty : (pos.entry - closePrice) * pos.qty;
        const acc = isReplay ? replayAccount : paperState;
        acc.cash = (Number(acc.cash) || 100000) + pnl;
        acc.realized = (Number(acc.realized) || 0) + pnl;
        acc.trades = Array.isArray(acc.trades) ? acc.trades : [];
        acc.trades.unshift({
          sym: pos.sym,
          type: pos.side === 'LONG' ? 'BUY' : 'SELL',
          qty: pos.qty,
          openPrice: pos.entry,
          closePrice,
          reason: reason || 'Manual Close',
          pnl,
          ts: Date.now()
        });
        if (acc.trades.length > 200) acc.trades.length = 200;
        if (isReplay) saveReplayAccount();
        else savePaper();
        if (typeof window.__renderPortfolioAccountModal === 'function') window.__renderPortfolioAccountModal();
        return pnl;
      };

      window.__getAccountStats = (isReplay) => {
        const acc = isReplay ? replayAccount : paperState;
        const openArr = isReplay ? (app.replay?.positions || []) : (paperState.positions || []);
        let openPnl = 0;
        const openRows = openArr.map(p => {
          const cur = getActiveBracketPrice(p.sym);
          const pnl = cur !== null ? (p.side === 'LONG' ? (cur - p.entry) * p.qty : (p.entry - cur) * p.qty) : 0;
          openPnl += pnl;
          return {
            sym: p.sym,
            type: p.side === 'LONG' ? 'BUY' : 'SELL',
            qty: p.qty,
            openPrice: p.entry,
            closePrice: null,
            reason: 'Open',
            pnl
          };
        });
        const closedTrades = Array.isArray(acc.trades) ? acc.trades : [];
        let wins = 0, losses = 0, sumWin = 0, sumLoss = 0;
        closedTrades.forEach(t => {
          const p = Number(t.pnl) || 0;
          if (p > 0) { wins++; sumWin += p; }
          else if (p < 0) { losses++; sumLoss += p; }
        });
        const cash = Number(acc.cash) || 100000;
        const closedCount = closedTrades.length;
        const winRate = closedCount > 0 ? (wins / closedCount) * 100 : 0;
        const avgProfit = wins > 0 ? sumWin / wins : 0;
        const avgLoss = losses > 0 ? Math.abs(sumLoss) / losses : 0;
        const netProfit = (Number(acc.realized) || 0) + openPnl;
        return {
          cash,
          equity: cash + openPnl,
          netProfit,
          closedCount,
          openCount: openRows.length,
          wins,
          losses,
          winRate,
          avgProfit,
          avgLoss,
          rows: [...openRows, ...closedTrades]
        };
      };

      window.__resetTradingAccount = (isReplay) => {
        if (isReplay) {
          replayAccount = { cash: 100000, realized: 0, trades: [] };
          if (app.replay) { app.replay.positions = []; app.replay.paperClosedPnl = 0; }
          saveReplayAccount();
        } else {
          paperState = { cash: 100000, realized: 0, positions: [], orders: [], trades: [] };
          savePaper();
          renderPaperUI();
        }
        window.__paperConfirmCloseIdx = -1;
        window.__paperConfirmReverseIdx = -1;
        window.__paperPendingEdit = null;
        app.charts.forEach(c => c.render());
      };

      window.__checkLivePaperSlTp = (sym, candle) => {
        if (isReplayTrading() || !candle || !paperState || !Array.isArray(paperState.positions) || !paperState.positions.length) return;
        const cur = Number(candle[4]);
        if (!Number.isFinite(cur)) return;
        let hitAny = false;
        for (let i = paperState.positions.length - 1; i >= 0; i--) {
          const p = paperState.positions[i];
          if (p.sym !== sym) continue;
          const isLong = p.side === 'LONG';
          let hitPrice = null, reason = '';
          if (p.sl && ((isLong && cur <= p.sl) || (!isLong && cur >= p.sl))) { hitPrice = p.sl; reason = 'SL Hit'; }
          else if (p.tp && ((isLong && cur >= p.tp) || (!isLong && cur <= p.tp))) { hitPrice = p.tp; reason = 'TP Hit'; }
          if (hitPrice !== null) {
            const pnl = window.__recordAccountTrade(false, p, hitPrice, reason);
            paperState.positions.splice(i, 1);
            hitAny = true;
            if (typeof showBrokerToast === 'function') showBrokerToast(`${reason}: ${p.side} ${formatDisplaySymbol(sym)} (${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)})`);
          }
        }
        if (hitAny) {
          savePaper();
          renderPaperUI();
          app.charts.forEach(c => c.render());
        }
      };
      const getSymPrice = (sym) => {
        const ch = (app.charts || []).find(c => c.symbol === sym);
        if (ch && ch.candles && ch.candles.length) return ch.candles[ch.candles.length - 1][4];
        return (app.watchlistQuotes && app.watchlistQuotes[sym]?.price) || (app.datasets[sym]?.slice(-1)[0]?.[4]) || 100;
      };
      const isReplayTrading = () => !!(app.replay && app.replay.active);
      const getActiveBracketPositions = () => {
        if (isReplayTrading()) {
          app.replay.positions = app.replay.positions || [];
          return app.replay.positions;
        }
        return (paperState && paperState.positions) || [];
      };
      const getActiveBracketPrice = (sym, chart = null) => {
        if (isReplayTrading()) {
          const c = chart || (app.charts || []).find(ch => ch.symbol === sym) || app.charts[app.activeChartIndex] || app.charts[0];
          const vis = c && c.getActiveCandles ? c.getActiveCandles() : [];
          if (vis.length) return vis[vis.length - 1][4];
        }
        return getSymPrice(sym);
      };

      window.__paperConfirmCloseIdx = -1;
      window.__paperConfirmReverseIdx = -1;
      window.__paperPendingEdit = null;
      window.__renderPaperOrdersOnCanvas = (chart, ctx, candles, chartW, chartH) => {
        chart._paperHitBoxes = [];
        chart._paperDragBoxes = [];
        if (!chart || !chart.symbol) return;
        const allPositions = getActiveBracketPositions();
        const ordList = isReplayTrading() ? [] : (paperState?.orders || []).filter(o => o.sym === chart.symbol);
        const cur = candles && candles.length ? candles[candles.length - 1][4] : null;

        const drawRoundRect = (x, y, w, h, rL, rR) => {
          const rl = Math.min(rL, h / 2, w / 2);
          const rr = Math.min(rR, h / 2, w / 2);
          ctx.beginPath();
          ctx.moveTo(x + rl, y);
          ctx.lineTo(x + w - rr, y);
          ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
          ctx.lineTo(x + w, y + h - rr);
          ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
          ctx.lineTo(x + rl, y + h);
          ctx.quadraticCurveTo(x, y + h, x, y + h - rl);
          ctx.lineTo(x, y + rl);
          ctx.quadraticCurveTo(x, y, x + rl, y);
          ctx.closePath();
        };

        const drawGripDots = (gx, gy, color) => {
          ctx.fillStyle = color;
          for (let col = 0; col < 2; col++) {
            for (let row = 0; row < 3; row++) {
              ctx.fillRect(gx + col * 3, gy + row * 3, 1.6, 1.6);
            }
          }
        };

        const drawCircleBtn = (cx, cy, r, fillCol, strokeCol, kind, globalIdx, disabled = false) => {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = disabled ? '#2f3542' : fillCol;
          ctx.fill();
          if (strokeCol && !disabled) {
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.25;
            ctx.stroke();
          }
          ctx.strokeStyle = disabled ? '#64748b' : (fillCol === '#090d14' ? strokeCol : '#ffffff');
          ctx.fillStyle = ctx.strokeStyle;
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          if (kind === 'close_init') {
            ctx.beginPath();
            ctx.moveTo(cx - 3.5, cy - 3.5); ctx.lineTo(cx + 3.5, cy + 3.5);
            ctx.moveTo(cx + 3.5, cy - 3.5); ctx.lineTo(cx - 3.5, cy + 3.5);
            ctx.stroke();
          } else if (kind === 'close_confirm' || kind === 'modify_confirm' || kind === 'reverse_confirm') {
            ctx.beginPath();
            ctx.moveTo(cx - 4, cy + 0.5); ctx.lineTo(cx - 1, cy + 3.5); ctx.lineTo(cx + 4.5, cy - 3);
            ctx.stroke();
          } else if (kind === 'close_cancel' || kind === 'modify_cancel' || kind === 'reverse_cancel') {
            ctx.beginPath();
            ctx.arc(cx, cy + 1, 4, Math.PI * 1.1, Math.PI * 0.15, false);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx - 4, cy - 1); ctx.lineTo(cx - 1.2, cy - 2.8); ctx.moveTo(cx - 4, cy - 1); ctx.lineTo(cx - 1.8, cy + 1.4);
            ctx.stroke();
          } else if (kind === 'reverse') {
            ctx.beginPath();
            ctx.moveTo(cx - 2.2, cy + 3.5); ctx.lineTo(cx - 2.2, cy - 3.5); ctx.lineTo(cx - 4.4, cy - 1.2);
            ctx.moveTo(cx + 2.2, cy - 3.5); ctx.lineTo(cx + 2.2, cy + 3.5); ctx.lineTo(cx + 4.4, cy + 1.2);
            ctx.stroke();
          } else if (kind === 'clear_sl' || kind === 'clear_tp') {
            ctx.beginPath();
            ctx.moveTo(cx - 3.5, cy); ctx.lineTo(cx + 3.5, cy);
            ctx.stroke();
          }
          ctx.restore();
          chart._paperHitBoxes.push({ cx, cy, r: r + 3, kind, index: globalIdx, disabled });
        };

        const drawBracketTag = (centerX, y, color, text, showGrip, dragKind, globalIdx, isDashedBorder = false) => {
          ctx.save();
          ctx.font = 'bold 11px monospace';
          const textW = ctx.measureText(text).width;
          const gripW = showGrip ? 15 : 6;
          const pillW = gripW + textW + 14;
          const pillH = 20;
          const x = Math.round(centerX - pillW / 2);
          const topY = Math.round(y - pillH / 2);
          const arrowTip = x + pillW + 5;

          ctx.beginPath();
          ctx.moveTo(x + 4, topY);
          ctx.lineTo(x + pillW, topY);
          ctx.lineTo(arrowTip, topY + pillH / 2);
          ctx.lineTo(x + pillW, topY + pillH);
          ctx.lineTo(x + 4, topY + pillH);
          ctx.quadraticCurveTo(x, topY + pillH, x, topY + pillH - 4);
          ctx.lineTo(x, topY + 4);
          ctx.quadraticCurveTo(x, topY, x + 4, topY);
          ctx.closePath();

          ctx.fillStyle = '#06090f';
          ctx.fill();
          ctx.strokeStyle = isDashedBorder ? '#475569' : color;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          if (showGrip && !isDashedBorder) {
            ctx.fillStyle = color;
            drawRoundRect(x, topY, 13, pillH, 4, 0);
            ctx.fill();
            drawGripDots(x + 4, topY + 6, '#090d14');
          } else if (showGrip && isDashedBorder) {
            drawGripDots(x + 5, topY + 6, '#64748b');
          }

          ctx.fillStyle = isDashedBorder ? '#94a3b8' : color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, x + gripW + 4, y + 0.5);
          ctx.restore();

          if (dragKind) {
            chart._paperDragBoxes.push({ x1: x - 4, y1: topY - 4, x2: arrowTip + 4, y2: topY + pillH + 4, kind: dragKind, index: globalIdx });
          }
          return { x, w: pillW, rightX: arrowTip };
        };

        allPositions.forEach((p, globalIdx) => {
          if (p.sym !== chart.symbol) return;
          const yEntry = Math.round(chart.priceToY(p.entry));
          if (yEntry < 8 || yEntry > chartH - 8) return;

          const isLong = p.side === 'LONG';
          const confirmActive = window.__paperConfirmCloseIdx === globalIdx;
          const confirmReverseActive = window.__paperConfirmReverseIdx === globalIdx;
          const pendingModifyActive = window.__paperPendingEdit && window.__paperPendingEdit.index === globalIdx;
          const isDraggingThis = chart.draggingPaperLine && chart.draggingPaperLine.index === globalIdx;

          // Preview flipped side & color immediately when ⇅ (reverse) is clicked
          const displayIsLong = confirmReverseActive ? !isLong : isLong;
          const mainCol = displayIsLong ? '#2962ff' : '#f23645';
          const slCol = '#f59e0b';
          const tpCol = '#089981';
          const hasSL = Number.isFinite(p.sl) && p.sl > 0;
          const hasTP = Number.isFinite(p.tp) && p.tp > 0;
          const ySL = hasSL ? Math.round(chart.priceToY(p.sl)) : null;
          const yTP = hasTP ? Math.round(chart.priceToY(p.tp)) : null;

          // Break-even / Trailing SL is allowed in profit, as long as SL & TP remain on valid sides of current market price
          const slValid = !hasSL || cur === null || (displayIsLong ? p.sl < cur : p.sl > cur);
          const tpValid = !hasTP || cur === null || (displayIsLong ? p.tp > cur : p.tp < cur);
          const canConfirmEdit = slValid && tpValid;

          const minY = Math.min(yEntry - 36, ySL !== null ? ySL - 16 : yEntry - 36, yTP !== null ? yTP - 16 : yEntry - 36);
          const maxY = Math.max(yEntry + 36, ySL !== null ? ySL + 16 : yEntry + 36, yTP !== null ? yTP + 16 : yEntry + 36);
          const isHovered = isDraggingThis || pendingModifyActive || confirmActive || confirmReverseActive || (chart.mouseX >= 0 && chart.mouseX <= chartW && chart.mouseY >= minY && chart.mouseY <= maxY);

          const anchorCenterX = Math.max(120, Math.min(chartW - 140, Math.round(chartW * 0.52)));
          const connX = Math.min(chartW - 20, anchorCenterX + 122);

          // 1. Shaded Profit / Risk Zones while dragging or confirming SL/TP (hidden if invalid; invalid lines get subtle warning strip)
          if (isDraggingThis || pendingModifyActive || confirmReverseActive) {
            if (hasSL && ySL >= 0 && ySL <= chartH) {
              ctx.save();
              if (!slValid) {
                ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
                ctx.fillRect(0, ySL - 8, chartW, 16);
              } else if (isDraggingThis || pendingModifyActive) {
                ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
                ctx.fillRect(0, Math.min(yEntry, ySL), chartW, Math.abs(ySL - yEntry));
              }
              ctx.restore();
            }
            if (hasTP && yTP >= 0 && yTP <= chartH) {
              ctx.save();
              if (!tpValid) {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
                ctx.fillRect(0, yTP - 8, chartW, 16);
              } else if (isDraggingThis || pendingModifyActive) {
                ctx.fillStyle = 'rgba(8, 153, 129, 0.12)';
                ctx.fillRect(0, Math.min(yEntry, yTP), chartW, Math.abs(yTP - yEntry));
              }
              ctx.restore();
            }
          }

          // 2. Attached SL Line & Pill (Break-Even / Trailing SL computes profit/loss dynamically from displayIsLong)
          if (hasSL && ySL >= 6 && ySL <= chartH - 6) {
            ctx.save();
            ctx.strokeStyle = slCol;
            ctx.lineWidth = 1.3;
            ctx.setLineDash([8, 3, 2, 3]);
            ctx.beginPath(); ctx.moveTo(0, ySL); ctx.lineTo(chartW, ySL); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            const slPnl = displayIsLong ? (p.sl - p.entry) * p.qty : (p.entry - p.sl) * p.qty;
            const slText = `${p.qty} | ${slPnl >= 0 ? '+' : '-'}${Math.abs(slPnl).toFixed(2)} USD`;
            const slBox = drawBracketTag(anchorCenterX, ySL, slCol, slText, isHovered, 'pos_sl', globalIdx, false);
            if (isHovered) {
              drawCircleBtn(slBox.x - 16, ySL, 9, '#090d14', slCol, 'clear_sl', globalIdx);
            }
          }

          // 3. Attached TP Line & Pill
          if (hasTP && yTP >= 6 && yTP <= chartH - 6) {
            ctx.save();
            ctx.strokeStyle = tpCol;
            ctx.lineWidth = 1.3;
            ctx.setLineDash([8, 3, 2, 3]);
            ctx.beginPath(); ctx.moveTo(0, yTP); ctx.lineTo(chartW, yTP); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            const tpPnl = displayIsLong ? (p.tp - p.entry) * p.qty : (p.entry - p.tp) * p.qty;
            const tpText = `${p.qty} | ${tpPnl >= 0 ? '+' : '-'}${Math.abs(tpPnl).toFixed(2)} USD`;
            const tpBox = drawBracketTag(anchorCenterX, yTP, tpCol, tpText, isHovered, 'pos_tp', globalIdx, false);
            if (isHovered) {
              drawCircleBtn(tpBox.x - 16, yTP, 9, '#090d14', tpCol, 'clear_tp', globalIdx);
            }
          }

          // 4. Main Entry Line + Connector Dots
          ctx.save();
          ctx.strokeStyle = mainCol;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(0, yEntry); ctx.lineTo(chartW, yEntry); ctx.stroke();
          if (isHovered) {
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
            ctx.setLineDash([2, 4]);
            ctx.beginPath(); ctx.moveTo(0, yEntry); ctx.lineTo(chartW, yEntry); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();

          if (isHovered) {
            const dotsY = [yEntry];
            if (hasSL && ySL >= 6 && ySL <= chartH - 6) dotsY.push(ySL);
            if (hasTP && yTP >= 6 && yTP <= chartH - 6) dotsY.push(yTP);
            const topConnY = Math.min(...dotsY);
            const botConnY = Math.max(...dotsY);
            ctx.save();
            if (dotsY.length > 1) {
              ctx.strokeStyle = mainCol;
              ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.moveTo(connX, topConnY); ctx.lineTo(connX, botConnY); ctx.stroke();
            }
            if (hasSL && ySL >= 6 && ySL <= chartH - 6) {
              ctx.fillStyle = slValid ? '#06090f' : slCol; ctx.strokeStyle = slCol; ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.arc(connX, ySL, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            if (hasTP && yTP >= 6 && yTP <= chartH - 6) {
              ctx.fillStyle = tpValid ? '#06090f' : tpCol; ctx.strokeStyle = tpCol; ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.arc(connX, yTP, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            ctx.fillStyle = confirmReverseActive ? '#06090f' : mainCol;
            ctx.strokeStyle = mainCol; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(connX, yEntry, 4, 0, Math.PI * 2); ctx.fill();
            if (confirmReverseActive) ctx.stroke();
            ctx.restore();
          }

          // 5. Split Main Entry Badge ([ 0.0414 | +0.62 USD ] or [ −0.0414 | -14.06 USD ])
          const pnl = cur !== null ? (isLong ? (cur - p.entry) * p.qty : (p.entry - cur) * p.qty) : 0;
          const qtyStr = `${displayIsLong ? '' : '−'}${p.qty}`;
          const pnlStr = `${pnl >= 0 ? '+' : '-'}${Math.abs(pnl).toFixed(2)} USD`;
          const pnlCol = pnl >= 0 ? '#10b981' : '#f23645';

          ctx.save();
          ctx.font = 'bold 11.5px monospace';
          const qW = Math.max(46, Math.round(ctx.measureText(qtyStr).width) + 16);
          const pW = Math.max(70, Math.round(ctx.measureText(pnlStr).width) + 16);
          const totW = qW + pW;
          const badgeX = Math.round(anchorCenterX - totW / 2);
          const badgeY = Math.round(yEntry - 11);
          const badgeH = 22;

          // Left solid colored half
          ctx.fillStyle = mainCol;
          drawRoundRect(badgeX, badgeY, qW + 4, badgeH, 5, 0);
          ctx.fill();

          // Outer dark right container + border
          ctx.fillStyle = '#06090f';
          drawRoundRect(badgeX + qW, badgeY + 1, pW - 1, badgeH - 2, 4, 4);
          ctx.fill();
          ctx.strokeStyle = mainCol;
          ctx.lineWidth = 2;
          drawRoundRect(badgeX, badgeY, totW, badgeH, 5, 5);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(qtyStr, badgeX + qW / 2, yEntry + 0.5);

          ctx.fillStyle = pnlCol;
          ctx.fillText(pnlStr, badgeX + qW + pW / 2, yEntry + 0.5);
          ctx.restore();

          // 6. Action Buttons (✓/↩ for Reverse, SL/TP edit, or Close; else ×/⇅) & Ghost SL/TP Pull Tabs
          if (isHovered) {
            if (confirmReverseActive) {
              drawCircleBtn(badgeX - 18, yEntry, 10, mainCol, mainCol, 'reverse_confirm', globalIdx, !canConfirmEdit);
              drawCircleBtn(badgeX - 42, yEntry, 10, '#090d14', mainCol, 'reverse_cancel', globalIdx, false);
            } else if (pendingModifyActive) {
              drawCircleBtn(badgeX - 18, yEntry, 10, mainCol, mainCol, 'modify_confirm', globalIdx, !canConfirmEdit);
              drawCircleBtn(badgeX - 42, yEntry, 10, '#090d14', mainCol, 'modify_cancel', globalIdx, false);
            } else if (confirmActive) {
              drawCircleBtn(badgeX - 18, yEntry, 10, mainCol, mainCol, 'close_confirm', globalIdx, false);
              drawCircleBtn(badgeX - 42, yEntry, 10, '#090d14', mainCol, 'close_cancel', globalIdx, false);
            } else {
              drawCircleBtn(badgeX - 16, yEntry, 10, '#090d14', mainCol, 'reverse', globalIdx, false);
              drawCircleBtn(badgeX - 40, yEntry, 10, mainCol, mainCol, 'close_init', globalIdx, false);
            }
            if (!hasSL && !isDraggingThis) {
              drawBracketTag(anchorCenterX - 38, displayIsLong ? (yEntry + 23) : (yEntry - 23), '#64748b', 'SL', true, 'add_sl', globalIdx, true);
            }
            if (!hasTP && !isDraggingThis) {
              drawBracketTag(anchorCenterX - 38, displayIsLong ? (yEntry - 23) : (yEntry + 23), '#64748b', 'TP', true, 'add_tp', globalIdx, true);
            }
          }
        });

        // Pending Limit Orders
        if (!isReplayTrading()) {
          (paperState?.orders || []).forEach((o, globalOrdIdx) => {
            if (o.sym !== chart.symbol) return;
            const y = Math.round(chart.priceToY(o.price));
            if (y < 6 || y > chartH - 6) return;
            ctx.save();
            ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(chartW, y); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            drawBracketTag(Math.round(chartW * 0.52), y, '#2563eb', `LMT ${o.side} ${o.qty} @ ${formatPrice(o.price, chart.symbol)}`, true, 'order_price', globalOrdIdx, false);
          });
        }

        // Connected Live Broker Orders & Positions (Drag-to-Modify on Chart)
        const lbBridge = window.__liveBrokerBridge;
        if (!isReplayTrading() && lbBridge && typeof lbBridge.isConnected === 'function' && lbBridge.isConnected()) {
          const brkTag = (lbBridge.getBrokerName() || 'BROKER').toUpperCase();
          const brkPos = lbBridge.getPositionsForSymbol(chart.symbol) || [];
          brkPos.forEach((bp) => {
            if (!Number.isFinite(Number(bp.entryPrice)) || Number(bp.entryPrice) <= 0) return;
            const yPos = Math.round(chart.priceToY(bp.entryPrice));
            if (yPos < 6 || yPos > chartH - 6) return;
            const col = bp.side === 'SELL' ? '#f43f5e' : '#10b981';
            ctx.save();
            ctx.strokeStyle = col; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(0, yPos); ctx.lineTo(chartW, yPos); ctx.stroke();
            ctx.restore();
            drawBracketTag(Math.round(chartW * 0.34), yPos, col, `${brkTag} POS ${bp.side} ${bp.qty} (${Number(bp.pnl || 0) >= 0 ? '+' : ''}${Number(bp.pnl || 0).toFixed(2)})`, false, null, -1, false);
          });
          const brkOrders = lbBridge.getOrdersForSymbol(chart.symbol) || [];
          brkOrders.forEach((bo, boIdx) => {
            if (!Number.isFinite(Number(bo.price)) || Number(bo.price) <= 0) return;
            const yOrd = Math.round(chart.priceToY(bo.price));
            if (yOrd < 6 || yOrd > chartH - 6) return;
            ctx.save();
            ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.moveTo(0, yOrd); ctx.lineTo(chartW, yOrd); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            const tag = drawBracketTag(Math.round(chartW * 0.66), yOrd, '#10b981', `${brkTag} LMT ${bo.side} ${bo.qty} @ ${formatPrice(bo.price, chart.symbol)}`, true, 'live_order_price', boIdx, false);
            const lastBox = chart._paperDragBoxes[chart._paperDragBoxes.length - 1];
            if (lastBox && tag) lastBox.orderId = bo.id;
          });
        }
      };

      // Feature #1: Click action handlers + drag handlers for Position Bracket (SL/TP/Close/Reverse)
      window.__findPaperActionTarget = (chart, mx, my) => {
        if (!chart || !Array.isArray(chart._paperHitBoxes)) return null;
        return chart._paperHitBoxes.find(b => Math.hypot(mx - b.cx, my - b.cy) <= b.r) || null;
      };
      window.__handlePaperActionClick = (chart, mx, my) => {
        const hit = window.__findPaperActionTarget(chart, mx, my);
        if (!hit) {
          if (window.__paperConfirmCloseIdx !== -1) {
            window.__paperConfirmCloseIdx = -1;
            return true;
          }
          return false;
        }
        if (hit.disabled) {
          if (typeof showBrokerToast === 'function') showBrokerToast('Adjust or remove invalid SL/TP before confirming');
          return true;
        }
        const posArr = getActiveBracketPositions();
        const p = posArr[hit.index];
        if (!p) return false;
        const cur = getActiveBracketPrice(p.sym, chart);
        if (hit.kind === 'modify_confirm') {
          window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          return true;
        }
        if (hit.kind === 'modify_cancel') {
          if (window.__paperPendingEdit && window.__paperPendingEdit.index === hit.index) {
            p.sl = window.__paperPendingEdit.origSl;
            p.tp = window.__paperPendingEdit.origTp;
          }
          window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          return true;
        }
        if (hit.kind === 'close_init') {
          window.__paperConfirmCloseIdx = hit.index;
          window.__paperConfirmReverseIdx = -1;
          return true;
        }
        if (hit.kind === 'close_cancel') {
          window.__paperConfirmCloseIdx = -1;
          return true;
        }
        if (hit.kind === 'close_confirm') {
          const pnl = window.__recordAccountTrade(isReplayTrading(), p, cur, 'Manual Close');
          if (isReplayTrading()) {
            app.replay.paperClosedPnl = (app.replay.paperClosedPnl || 0) + pnl;
          }
          posArr.splice(hit.index, 1);
          window.__paperConfirmCloseIdx = -1;
          window.__paperConfirmReverseIdx = -1;
          window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          if (typeof showBrokerToast === 'function') showBrokerToast(`Closed ${p.side} ${p.qty} ${formatDisplaySymbol(p.sym)} (${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)})`);
          return true;
        }
        if (hit.kind === 'reverse') {
          if (!window.__paperPendingEdit || window.__paperPendingEdit.index !== hit.index) {
            window.__paperPendingEdit = { index: hit.index, origSl: p.sl ?? null, origTp: p.tp ?? null };
          }
          window.__paperConfirmReverseIdx = hit.index;
          window.__paperConfirmCloseIdx = -1;
          return true;
        }
        if (hit.kind === 'reverse_cancel') {
          if (window.__paperPendingEdit && window.__paperPendingEdit.index === hit.index) {
            p.sl = window.__paperPendingEdit.origSl;
            p.tp = window.__paperPendingEdit.origTp;
          }
          window.__paperConfirmReverseIdx = -1;
          window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          return true;
        }
        if (hit.kind === 'reverse_confirm') {
          const pnl = window.__recordAccountTrade(isReplayTrading(), p, cur, 'Reversed');
          if (isReplayTrading()) {
            app.replay.paperClosedPnl = (app.replay.paperClosedPnl || 0) + pnl;
          }
          p.side = p.side === 'LONG' ? 'SHORT' : 'LONG';
          p.entry = cur;
          const isNowLong = p.side === 'LONG';
          if (p.sl && ((isNowLong && p.sl >= cur) || (!isNowLong && p.sl <= cur))) p.sl = null;
          if (p.tp && ((isNowLong && p.tp <= cur) || (!isNowLong && p.tp >= cur))) p.tp = null;
          window.__paperConfirmCloseIdx = -1;
          window.__paperConfirmReverseIdx = -1;
          window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          if (typeof showBrokerToast === 'function') showBrokerToast(`Reversed to ${p.side} ${p.qty} ${formatDisplaySymbol(p.sym)} @ ${formatPrice(cur, p.sym)}`);
          return true;
        }
        if (hit.kind === 'clear_sl') {
          p.sl = null;
          if (window.__paperPendingEdit && window.__paperPendingEdit.index === hit.index && window.__paperConfirmReverseIdx !== hit.index) window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          return true;
        }
        if (hit.kind === 'clear_tp') {
          p.tp = null;
          if (window.__paperPendingEdit && window.__paperPendingEdit.index === hit.index && window.__paperConfirmReverseIdx !== hit.index) window.__paperPendingEdit = null;
          window.__commitPaperDrag();
          return true;
        }
        return false;
      };
      window.__findPaperDragTarget = (chart, mx, my) => {
        if (!chart || !chart.symbol || mx < 0 || mx > (chart.width - chart.priceScaleWidth)) return null;
        if (Array.isArray(chart._paperDragBoxes)) {
          const boxHit = chart._paperDragBoxes.find(b => mx >= b.x1 && mx <= b.x2 && my >= b.y1 && my <= b.y2);
          if (boxHit) {
            if (boxHit.kind === 'add_sl') return { kind: 'pos_sl', index: boxHit.index };
            if (boxHit.kind === 'add_tp') return { kind: 'pos_tp', index: boxHit.index };
            return { kind: boxHit.kind, index: boxHit.index, orderId: boxHit.orderId };
          }
        }
        const tol = 7;
        const posArr = getActiveBracketPositions();
        for (let i = 0; i < posArr.length; i++) {
          const p = posArr[i];
          if (p.sym !== chart.symbol) continue;
          if (p.sl && Math.abs(my - chart.priceToY(p.sl)) <= tol) return { kind: 'pos_sl', index: i };
          if (p.tp && Math.abs(my - chart.priceToY(p.tp)) <= tol) return { kind: 'pos_tp', index: i };
        }
        if (!isReplayTrading()) {
          for (let i = 0; i < (paperState?.orders || []).length; i++) {
            const o = paperState.orders[i];
            if (o.sym !== chart.symbol) continue;
            if (o.price && Math.abs(my - chart.priceToY(o.price)) <= tol) return { kind: 'order_price', index: i };
          }
          const lbBridge = window.__liveBrokerBridge;
          if (lbBridge && typeof lbBridge.isConnected === 'function' && lbBridge.isConnected()) {
            const brkOrders = lbBridge.getOrdersForSymbol(chart.symbol) || [];
            for (let i = 0; i < brkOrders.length; i++) {
              const bo = brkOrders[i];
              if (bo.price && Math.abs(my - chart.priceToY(bo.price)) <= tol) {
                return { kind: 'live_order_price', index: i, orderId: bo.id };
              }
            }
          }
        }
        return null;
      };
      window.__updatePaperDrag = (chart, target, newPrice) => {
        if (!target || !Number.isFinite(newPrice) || newPrice <= 0) return;
        const decimals = newPrice < 10 ? 4 : 2;
        const rounded = Number(newPrice.toFixed(decimals));
        const posArr = getActiveBracketPositions();
        if ((target.kind === 'pos_sl' || target.kind === 'pos_tp') && posArr[target.index]) {
          const p = posArr[target.index];
          if (!window.__paperPendingEdit || window.__paperPendingEdit.index !== target.index) {
            window.__paperPendingEdit = { index: target.index, origSl: p.sl ?? null, origTp: p.tp ?? null };
          }
          if (target.kind === 'pos_sl') p.sl = rounded;
          else p.tp = rounded;
        } else if (!isReplayTrading() && target.kind === 'order_price' && paperState?.orders[target.index]) {
          paperState.orders[target.index].price = rounded;
        } else if (!isReplayTrading() && target.kind === 'live_order_price' && target.orderId && window.__liveBrokerBridge) {
          const brkOrders = window.__liveBrokerBridge.getOrdersForSymbol(chart.symbol) || [];
          const ord = brkOrders.find(o => String(o.id) === String(target.orderId));
          if (ord) {
            ord.price = rounded;
            window.__liveBrokerDragPending = { orderId: ord.id, price: rounded };
          }
        }
      };
      window.__commitPaperDrag = () => {
        if (window.__liveBrokerDragPending && window.__liveBrokerBridge) {
          const pending = window.__liveBrokerDragPending;
          window.__liveBrokerDragPending = null;
          window.__liveBrokerBridge.modifyOrderPrice(pending.orderId, pending.price);
        }
        if (!isReplayTrading()) {
          savePaper();
          renderPaperUI();
        }
        app.charts.forEach(c => c.render());
      };

      window.__syncQuickTradePrices = (sym, lastClose) => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        if (!ch || ch.symbol !== sym || !Number.isFinite(lastClose)) return;
        const sEl = document.getElementById('qtSellPrice');
        const bEl = document.getElementById('qtBuyPrice');
        if (sEl) sEl.textContent = formatPrice(lastClose, sym);
        if (bEl) bEl.textContent = formatPrice(lastClose, sym);
      };
      (function initQuickTradeAndEconCalendar() {
        const qtBox = document.getElementById('cpQuickTradeBox');
        const btnQtToggle = document.getElementById('btnToggleQuickTrade');
        if (btnQtToggle && qtBox) {
          btnQtToggle.addEventListener('click', () => {
            const isOpen = qtBox.classList.toggle('open');
            btnQtToggle.classList.toggle('active', isOpen);
            const ch = app.charts[app.activeChartIndex] || app.charts[0];
            if (isOpen && ch) window.__syncQuickTradePrices(ch.symbol, getActiveBracketPrice(ch.symbol, ch));
          });
        }
        window.__resolveDirectionalBrackets = (side, entry, rawSl, rawTp, chart, autoFallback = true) => {
          const isLong = side === 'LONG' || side === 'BUY';
          if (!Number.isFinite(entry) || entry <= 0) return { sl: null, tp: null };
          const dec = entry < 10 ? 4 : 2;
          const rnd = (v) => Number(Math.max(1e-8, v).toFixed(dec));
          const hasSlIn = Number.isFinite(rawSl) && rawSl > 0;
          const hasTpIn = Number.isFinite(rawTp) && rawTp > 0;
          let sl = null, tp = null;

          if (hasSlIn || hasTpIn) {
            if (hasSlIn) {
              const dist = Math.abs(entry - rawSl) || entry * 0.015;
              sl = isLong ? (rawSl < entry ? rawSl : entry - dist) : (rawSl > entry ? rawSl : entry + dist);
            }
            if (hasTpIn) {
              const dist = Math.abs(rawTp - entry) || entry * 0.03;
              tp = isLong ? (rawTp > entry ? rawTp : entry + dist) : (rawTp < entry ? rawTp : entry - dist);
            }
          } else if (autoFallback) {
            const wantType = isLong ? 'long' : 'short';
            const sel = chart && chart.selectedDrawing && chart.selectedDrawing.type === wantType ? chart.selectedDrawing : null;
            const list = (chart && Array.isArray(chart.drawings)) ? chart.drawings : [];
            const match = sel || [...list].reverse().find(d => d && d.type === wantType);
            if (match && typeof chart.normalizePositionDrawing === 'function') {
              const norm = chart.normalizePositionDrawing(match);
              if (isLong ? (norm.slPrice < entry && entry < norm.tpPrice) : (norm.tpPrice < entry && entry < norm.slPrice)) {
                sl = norm.slPrice;
                tp = norm.tpPrice;
              } else {
                const riskPct = Math.max(0.002, Math.abs(norm.entry - norm.slPrice) / Math.max(1e-9, norm.entry));
                const rewPct = Math.max(0.004, Math.abs(norm.tpPrice - norm.entry) / Math.max(1e-9, norm.entry));
                sl = isLong ? entry * (1 - riskPct) : entry * (1 + riskPct);
                tp = isLong ? entry * (1 + rewPct) : entry * (1 - rewPct);
              }
            } else {
              const visSpan = (chart && Number.isFinite(chart.maxT) && Number.isFinite(chart.minT) && entry > 0)
                ? ((chart.maxT - chart.minT) / entry)
                : 0.04;
              const baseRiskPct = Math.max(0.0025, Math.min(0.015, visSpan * 0.16));
              sl = isLong ? entry * (1 - baseRiskPct) : entry * (1 + baseRiskPct);
              tp = isLong ? entry * (1 + baseRiskPct * 2) : entry * (1 - baseRiskPct * 2);
            }
          }
          return {
            sl: sl !== null ? rnd(sl) : null,
            tp: tp !== null ? rnd(tp) : null
          };
        };

        window.__executePositionDrawingOrder = (chart, side, entry, sl, tp, qtyVal) => {
          const sym = (chart && chart.symbol) || 'BTCUSDT';
          const cur = getActiveBracketPrice(sym, chart);
          const qty = Math.max(0.001, Number.isFinite(qtyVal) && qtyVal > 0 ? Number(qtyVal.toFixed(4)) : (parseFloat(document.getElementById('paperQtyInput')?.value) || 1));
          const dec = entry < 10 ? 4 : 2;
          const rSl = Number(sl.toFixed(dec));
          const rTp = Number(tp.toFixed(dec));
          const rEnt = Number(entry.toFixed(dec));
          const isNearMarket = Number.isFinite(cur) && cur > 0 && Math.abs(rEnt - cur) <= cur * 0.003;
          if (isReplayTrading()) {
            app.replay.positions = app.replay.positions || [];
            app.replay.positions.push({ sym, side, qty, entry: isNearMarket ? cur : rEnt, sl: rSl, tp: rTp });
          } else if (isNearMarket) {
            paperState.positions.push({ sym, side, qty, entry: cur, sl: rSl, tp: rTp });
            savePaper(); renderPaperUI();
          } else {
            paperState.orders.push({ sym, side: side === 'LONG' ? 'BUY' : 'SELL', qty, price: rEnt, sl: rSl, tp: rTp });
            savePaper(); renderPaperUI();
          }
          app.charts.forEach(c => c.render());
          if (typeof showBrokerToast === 'function') {
            showBrokerToast(`${side} ${qty} ${formatDisplaySymbol(sym)} @ ${formatPrice(isNearMarket ? cur : rEnt, sym)} | SL ${formatPrice(rSl, sym)} • TP ${formatPrice(rTp, sym)}`);
          }
        };

        const placeQuickOrder = (side) => {
          if (isReplayTrading() && typeof window.__enterReplaySide === 'function') {
            window.__enterReplaySide(side);
            return;
          }
          const ch = app.charts[app.activeChartIndex] || app.charts[0];
          const sym = (ch && ch.symbol) || 'BTCUSDT';
          const cur = getSymPrice(sym);
          const qty = Math.max(0.001, parseFloat(document.getElementById('qtQtyInput')?.value) || 1);
          const br = window.__resolveDirectionalBrackets(side, cur, null, null, ch, true);
          paperState.positions.push({ sym, side, qty, entry: cur, sl: br.sl, tp: br.tp });
          savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
          if (typeof showBrokerToast === 'function') {
            showBrokerToast(`Quick ${side} ${qty} ${formatDisplaySymbol(sym)} @ ${formatPrice(cur, sym)} (SL ${br.sl} / TP ${br.tp})`);
          }
        };
        document.getElementById('btnQtBuy')?.addEventListener('click', () => placeQuickOrder('LONG'));
        document.getElementById('btnQtSell')?.addEventListener('click', () => placeQuickOrder('SHORT'));

        // Feature #3: Economic Calendar & Timeline Markers Controller
        app.econEvents = app.econEvents || [];
        app.showEconMarkers = true;
        let econFilter = 'all';
        const renderEconCalTable = () => {
          const tbody = document.getElementById('econCalTableBody');
          if (!tbody) return;
          const rows = (app.econEvents || []).filter(e => econFilter === 'all' || e.impact === econFilter);
          tbody.innerHTML = rows.slice(0, 120).map(ev => {
            const evTs = Number(ev.ts || ev.tsSec);
            const dt = evTs ? new Date(evTs * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (ev.date || '--');
            return `<tr>
              <td style="font-family:monospace;color:#94a3b8;white-space:nowrap;">${escapeAlertHtml(dt)}</td>
              <td><b>${escapeAlertHtml(ev.country || '')}</b></td>
              <td><span class="cp-impact-pill cp-impact-${escapeAlertHtml(ev.impact || 'Low')}">${escapeAlertHtml(ev.impact || 'Low')}</span></td>
              <td>${escapeAlertHtml(ev.title || '')}</td>
              <td style="font-family:monospace;">${escapeAlertHtml(ev.forecast || '--')}</td>
              <td style="font-family:monospace;color:#94a3b8;">${escapeAlertHtml(ev.previous || '--')}</td>
            </tr>`;
          }).join('') || '<tr><td colspan="6" style="text-align:center;color:#64748b;">No matching events found.</td></tr>';
        };
        const fetchEconEvents = async () => {
          const badge = document.getElementById('econCalSourceBadge');
          try {
            const r = await fetch('/api/calendar/events');
            const d = await r.json();
            app.econEvents = Array.isArray(d.events) ? d.events : [];
            if (badge) badge.textContent = d.fallback ? 'Offline Schedule' : `Live Feed (${app.econEvents.length} events)`;
            renderEconCalTable();
            app.charts.forEach(c => c.render());
          } catch {
            if (badge) badge.textContent = 'Calendar unavailable';
          }
        };
        const econModal = document.getElementById('econCalendarModal');
        document.getElementById('btnOpenEconCal')?.addEventListener('click', () => {
          if (econModal) econModal.classList.add('open');
          if (!app.econEvents || app.econEvents.length === 0) fetchEconEvents();
          else renderEconCalTable();
        });
        document.getElementById('btnCloseEconCalModal')?.addEventListener('click', () => econModal?.classList.remove('open'));
        econModal?.addEventListener('click', (e) => { if (e.target === econModal) econModal.classList.remove('open'); });
        document.querySelectorAll('[data-econ-filter]').forEach(btn => {
          btn.addEventListener('click', () => {
            econFilter = btn.dataset.econFilter || 'all';
            document.querySelectorAll('[data-econ-filter]').forEach(b => b.classList.toggle('active', b === btn));
            renderEconCalTable();
          });
        });
        document.getElementById('chkShowEconMarkers')?.addEventListener('change', (e) => {
          app.showEconMarkers = !!e.target.checked;
          app.charts.forEach(c => c.render());
        });
        setTimeout(fetchEconEvents, 1200);
      })();

      const renderPaperUI = () => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = (ch && ch.symbol) || 'BTCUSDT';
        const badge = document.getElementById('paperSymBadge'); if (badge) badge.textContent = formatDisplaySymbol(sym);
        let openPnl = 0;
        const tbody = document.getElementById('paperPosBody');
        const rowsHtml = [];
        (paperState.positions || []).forEach((p, idx) => {
          const cur = getSymPrice(p.sym);
          const pnl = p.side === 'LONG' ? (cur - p.entry) * p.qty : (p.entry - cur) * p.qty;
          openPnl += pnl;
          rowsHtml.push(`<tr><td><b>${formatDisplaySymbol(p.sym)}</b></td><td style="color:${p.side === 'LONG' ? '#10b981' : '#f43f5e'};">${p.side}</td><td>${p.qty}</td><td>${p.entry.toFixed(2)}</td><td style="color:${pnl >= 0 ? '#10b981' : '#f43f5e'};font-weight:700;">${pnl >= 0 ? '+' : ''}$$${pnl.toFixed(2)}</td><td><button type="button" class="ot-mini-btn" data-paperclose="${idx}">Close</button></td></tr>`);
        });
        (paperState.orders || []).forEach((o, idx) => {
          rowsHtml.push(`<tr><td>${formatDisplaySymbol(o.sym)}</td><td style="color:#38bdf8;">LMT ${o.side}</td><td>${o.qty}</td><td>${o.price.toFixed(2)}</td><td>Pending</td><td><button type="button" class="ot-mini-btn" data-ordercancel="${idx}">Cancel</button></td></tr>`);
        });
        if (tbody) {
          tbody.innerHTML = rowsHtml.join('') || '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:12px;">No open positions or pending limit orders.</td></tr>';
          tbody.querySelectorAll('[data-paperclose]').forEach(b => b.addEventListener('click', () => {
            const idx = parseInt(b.dataset.paperclose, 10);
            const p = paperState.positions[idx];
            if (!p) return;
            const cur = getSymPrice(p.sym);
            window.__recordAccountTrade(false, p, cur, 'Manual Close');
            paperState.positions.splice(idx, 1);
            savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
          }));
          tbody.querySelectorAll('[data-ordercancel]').forEach(b => b.addEventListener('click', () => {
            paperState.orders.splice(parseInt(b.dataset.ordercancel, 10), 1);
            savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
          }));
        }
        document.getElementById('paperCashVal').textContent = '$' + paperState.cash.toFixed(2);
        document.getElementById('paperEqVal').textContent = '$' + (paperState.cash + openPnl).toFixed(2);
        const opEl = document.getElementById('paperOpenPnlVal');
        opEl.textContent = (openPnl >= 0 ? '+$' : '-$') + Math.abs(openPnl).toFixed(2);
        opEl.style.color = openPnl >= 0 ? '#10b981' : '#f43f5e';
        const rEl = document.getElementById('paperRealizedVal');
        rEl.textContent = (paperState.realized >= 0 ? '+$' : '-$') + Math.abs(paperState.realized).toFixed(2);
        rEl.style.color = paperState.realized >= 0 ? '#10b981' : '#f43f5e';
      };

      const placePaperOrder = (side) => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = (ch && ch.symbol) || 'BTCUSDT';
        const type = document.getElementById('paperOrderType')?.value || 'MARKET';
        const qty = Math.max(0.0001, parseFloat(document.getElementById('paperQtyInput')?.value) || 1);
        const lim = parseFloat(document.getElementById('paperLimitPriceInput')?.value);
        const rawSl = parseFloat(document.getElementById('paperSlInput')?.value) || null;
        const rawTp = parseFloat(document.getElementById('paperTpInput')?.value) || null;
        const autoChk = document.getElementById('paperAutoBracketChk');
        const autoFallback = !autoChk || autoChk.checked;
        const cur = getSymPrice(sym);
        const refEntry = (type === 'LIMIT' && lim > 0) ? lim : cur;
        const br = typeof window.__resolveDirectionalBrackets === 'function'
          ? window.__resolveDirectionalBrackets(side, refEntry, rawSl, rawTp, ch, autoFallback)
          : { sl: rawSl, tp: rawTp };
        if (type === 'LIMIT' && lim > 0) {
          paperState.orders.push({ sym, side: side === 'LONG' ? 'BUY' : 'SELL', qty, price: lim, sl: br.sl, tp: br.tp });
        } else {
          paperState.positions.push({ sym, side, qty, entry: cur, sl: br.sl, tp: br.tp });
        }
        savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
      };

      const executeDomOrder = async (side, domPrice, orderType = 'LIMIT') => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = (ch && ch.symbol) || 'BTCUSDT';
        const qty = Math.max(0.0001, parseFloat(document.getElementById('paperQtyInput')?.value) || 1);
        const rawSl = parseFloat(document.getElementById('paperSlInput')?.value) || null;
        const rawTp = parseFloat(document.getElementById('paperTpInput')?.value) || null;
        const autoChk = document.getElementById('paperAutoBracketChk');
        const autoFallback = !autoChk || autoChk.checked;
        const br = typeof window.__resolveDirectionalBrackets === 'function'
          ? window.__resolveDirectionalBrackets(side, domPrice, rawSl, rawTp, ch, autoFallback)
          : { sl: rawSl, tp: rawTp };

        if (window.__liveBrokerBridge && window.__liveBrokerBridge.isConnected()) {
          return window.__liveBrokerBridge.placeBracketOrder({
            symbol: sym,
            side: side === 'LONG' ? 'BUY' : 'SELL',
            qty,
            entry: domPrice,
            sl: br.sl,
            tp: br.tp,
            orderType
          });
        }

        if (orderType === 'LIMIT') {
          paperState.orders.push({ sym, side: side === 'LONG' ? 'BUY' : 'SELL', qty, price: domPrice, sl: br.sl, tp: br.tp });
        } else {
          paperState.positions.push({ sym, side, qty, entry: domPrice, sl: br.sl, tp: br.tp });
        }
        savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
        if (typeof showToast === 'function') {
          showToast('DOM Order Placed', `${side === 'LONG' ? 'BUY' : 'SELL'} ${qty} ${sym} ${orderType} @ ${domPrice}`);
        }
        return { ok: true };
      };

      const loadDomLadder = async () => {
        const domEl = document.getElementById('paperDomLadder');
        if (!domEl) return;
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = (ch && ch.symbol) || 'BTCUSDT';
        const cur = getSymPrice(sym);
        const pxDec = cur > 0 && cur < 0.1 ? 6 : (cur > 0 && cur < 10 ? 4 : 2);
        let asks = [], bids = [];
        if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(sym)) {
          try {
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), 2200) : null;
            const r = await fetch('/api/binance/depth?symbol=' + encodeURIComponent(sym) + '&limit=8', ctrl ? { signal: ctrl.signal } : undefined);
            if (timer) clearTimeout(timer);
            if (r.ok) {
              const d = await r.json();
              asks = (d.asks || []).slice(0, 6).reverse();
              bids = (d.bids || []).slice(0, 6);
            }
          } catch {}
        }
        if (asks.length === 0) {
          const tick = Math.max(cur * 0.0004, cur > 0 && cur < 10 ? 0.0005 : 0.01);
          asks = Array.from({ length: 6 }, (_, i) => [cur + (6 - i) * tick, (12 + i * 7).toFixed(2)]);
          bids = Array.from({ length: 6 }, (_, i) => [cur - (i + 1) * tick, (14 + i * 6).toFixed(2)]);
        }
        const spread = (asks.length && bids.length) ? Math.abs(asks[asks.length - 1][0] - bids[0][0]).toFixed(pxDec) : '0.00';
        domEl.innerHTML =
          asks.map(a => `<div class="dom-row ask" data-domprice="${Number(a[0])}" data-domside="SHORT" title="Click: fill Limit Sell • Double-click (or ⚡ 1-Click): instant Sell Limit"><span>ASK <button type="button" class="alert-mini-btn" data-domexec="SHORT" style="padding:1px 4px;font-size:9px;margin-left:3px;color:#fda4af;">SELL</button></span><span>${Number(a[0]).toFixed(pxDec)}</span><span>${Number(a[1]).toFixed(2)}</span></div>`).join('') +
          `<div class="dom-spread">Spread: ${escapeAlertHtml(spread)} | Mid: ${cur.toFixed(pxDec)}</div>` +
          bids.map(b => `<div class="dom-row bid" data-domprice="${Number(b[0])}" data-domside="LONG" title="Click: fill Limit Buy • Double-click (or ⚡ 1-Click): instant Buy Limit"><span>BID <button type="button" class="alert-mini-btn" data-domexec="LONG" style="padding:1px 4px;font-size:9px;margin-left:3px;color:#6ee7b7;">BUY</button></span><span>${Number(b[0]).toFixed(pxDec)}</span><span>${Number(b[1]).toFixed(2)}</span></div>`).join('');

        domEl.querySelectorAll('.dom-row').forEach(row => {
          row.addEventListener('click', (e) => {
            const btnExec = e.target.closest('[data-domexec]');
            const domPrice = Number(row.dataset.domprice);
            const domSide = btnExec ? btnExec.dataset.domexec : row.dataset.domside;
            const lInp = document.getElementById('paperLimitPriceInput');
            const tSel = document.getElementById('paperOrderType');
            if (lInp && Number.isFinite(domPrice)) lInp.value = domPrice.toFixed(pxDec);
            if (tSel) tSel.value = 'LIMIT';
            const oneClick = document.getElementById('chkDomOneClick')?.checked;
            if ((btnExec || oneClick) && Number.isFinite(domPrice) && domPrice > 0) {
              executeDomOrder(domSide, domPrice, 'LIMIT');
            }
          });
          row.addEventListener('dblclick', () => {
            const domPrice = Number(row.dataset.domprice);
            const domSide = row.dataset.domside || 'LONG';
            if (Number.isFinite(domPrice) && domPrice > 0) {
              executeDomOrder(domSide, domPrice, 'LIMIT');
            }
          });
        });
      };

      const paperModal = document.getElementById('paperTradeModal');
      const openPaperModal = () => { if (paperModal) { renderPaperUI(); loadDomLadder(); paperModal.classList.add('open'); } };
      window.openPaperModal = openPaperModal;
      ['btnToolOpenPaper', 'btnFooterPaper'].forEach(id => { document.getElementById(id)?.addEventListener('click', openPaperModal); });
      document.getElementById('btnClosePaperModal')?.addEventListener('click', () => paperModal.classList.remove('open'));
      document.getElementById('btnPaperBuy')?.addEventListener('click', () => placePaperOrder('LONG'));
      document.getElementById('btnPaperSell')?.addEventListener('click', () => placePaperOrder('SHORT'));
      document.getElementById('btnRefreshDom')?.addEventListener('click', loadDomLadder);
      document.getElementById('btnPaperReset')?.addEventListener('click', () => {
        paperState = { cash: 100000, realized: 0, positions: [], orders: [] };
        savePaper(); renderPaperUI(); app.charts.forEach(c => c.render());
      });

      // 3. Social Hub (Ideas + Comments, Minds, Contests, Profile Badge & Priority Support)
      const SOC_KEY = 'cp_social_hub_v1';
      let socStore = null;
      try { socStore = JSON.parse(localStorage.getItem(SOC_KEY) || 'null'); } catch {}
      if (!socStore || typeof socStore !== 'object') {
        socStore = {
          ideas: [
            { id: 1, sym: 'BTCUSDT', title: 'BTC Ascending Channel Breakout', bias: 'LONG', body: 'Strong spot volume holding above 21 EMA.', votes: 42, comments: ['Great R:R on 4H!'] },
            { id: 2, sym: '^NSEI', title: 'NIFTY 50 Support Reclaim @ 200 EMA', bias: 'LONG', body: 'BankNifty leading breadth reversal.', votes: 29, comments: [] }
          ],
          minds: [
            { txt: '$BTCUSDT Open Interest surging — watching 15m TPO POC.', ts: 'Just now' },
            { txt: '$NVDA Earnings momentum holding above VWAP.', ts: '12m ago' }
          ],
          contests: [
            { name: 'Global Crypto Futures Cup', vis: 'Public', prize: '$5,000 Paper Challenge', joined: true, leader: '+28.4%' },
            { name: 'Private Friends Scalping League', vis: 'Private', prize: 'Invite Code #CP2026', joined: false, leader: '+14.2%' }
          ],
          tickets: [],
          profile: { badge: 'ULTIMATE ★', sig: 'Price Action & Orderflow Trader', web: '' }
        };
      }
      const saveSoc = () => { try { localStorage.setItem(SOC_KEY, JSON.stringify(socStore)); } catch {} };
      const renderSocialHub = () => {
        const iEl = document.getElementById('socIdeasFeed');
        if (iEl) {
          iEl.innerHTML = (socStore.ideas || []).map((it, idx) => `<div class="soc-card">
            <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;">
              <span>[${escapeAlertHtml(it.sym)}] ${escapeAlertHtml(it.title)} <span style="font-size:10px;padding:2px 6px;border-radius:4px;background:${it.bias === 'SHORT' ? '#881337' : '#065f46'};">${escapeAlertHtml(it.bias)}</span></span>
              <button type="button" class="ot-mini-btn" data-upvote="${idx}">👍 ${Number(it.votes) || 0}</button>
            </div>
            <div style="font-size:11.5px;color:#94a3b8;margin:4px 0;">${escapeAlertHtml(it.body)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:6px;">${(it.comments || []).map(c => `<div style="padding:3px 6px;background:#060709;border-radius:4px;margin-bottom:3px;">💬 ${escapeAlertHtml(c)}</div>`).join('')}</div>
            <div style="display:flex;gap:4px;margin-top:4px;"><input type="text" class="wl-pro-select" placeholder="Add comment..." id="socCmtInp_${idx}"><button type="button" class="ot-mini-btn" data-addcmt="${idx}">Comment</button></div>
          </div>`).join('');
          iEl.querySelectorAll('[data-upvote]').forEach(b => b.addEventListener('click', () => {
            const idx = parseInt(b.dataset.upvote, 10);
            socStore.ideas[idx].votes = (socStore.ideas[idx].votes || 0) + 1;
            saveSoc(); renderSocialHub();
          }));
          iEl.querySelectorAll('[data-addcmt]').forEach(b => b.addEventListener('click', () => {
            const idx = parseInt(b.dataset.addcmt, 10);
            const inp = document.getElementById('socCmtInp_' + idx);
            if (inp && inp.value.trim()) { socStore.ideas[idx].comments.push(inp.value.trim()); saveSoc(); renderSocialHub(); }
          }));
        }
        const mEl = document.getElementById('socMindsFeed');
        if (mEl) mEl.innerHTML = (socStore.minds || []).map(m => `<div class="soc-card"><div style="font-size:12px;color:#e2e8f0;">${escapeAlertHtml(m.txt)}</div><div style="font-size:10px;color:#64748b;margin-top:3px;">${escapeAlertHtml(m.ts)}</div></div>`).join('');
        const cEl = document.getElementById('socContestsList');
        if (cEl) {
          cEl.innerHTML = (socStore.contests || []).map((c, idx) => `<div class="soc-card" style="display:flex;justify-content:space-between;align-items:center;">
            <div><div style="font-size:12.5px;font-weight:700;">${escapeAlertHtml(c.name)} <span style="font-size:10px;color:#38bdf8;">(${escapeAlertHtml(c.vis)})</span></div><div style="font-size:11px;color:#94a3b8;">Goal/Prize: ${escapeAlertHtml(c.prize)} • Leader: ${escapeAlertHtml(c.leader)}</div></div>
            <button type="button" class="ot-mini-btn ${c.joined ? 'active' : ''}" data-join="${idx}">${c.joined ? '✓ Joined' : 'Join Contest'}</button>
          </div>`).join('');
          cEl.querySelectorAll('[data-join]').forEach(b => b.addEventListener('click', () => {
            const c = socStore.contests[parseInt(b.dataset.join, 10)];
            c.joined = !c.joined; saveSoc(); renderSocialHub();
          }));
        }
        const tEl = document.getElementById('socTicketsList');
        if (tEl) tEl.innerHTML = (socStore.tickets || []).map(t => `<div style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);">🎫 <b>${escapeAlertHtml(t.id)}</b> — ${escapeAlertHtml(t.subject)} <span style="color:#10b981;">[${escapeAlertHtml(t.status)}${t.sla ? ' • ' + escapeAlertHtml(t.sla) : ''}]</span></div>`).join('');
      };

      const syncPriorityTicketsFromServer = async () => {
        try {
          const tok = localStorage.getItem('cp_auth_token') || '';
          const r = await fetch('/api/support/tickets', { headers: tok ? { 'x-auth-token': tok } : {} });
          if (r && r.ok) {
            const d = await r.json();
            if (d && d.ok && Array.isArray(d.tickets)) {
              const seen = new Set(d.tickets.map(x => x.id));
              const localOnly = (socStore.tickets || []).filter(x => !seen.has(x.id));
              socStore.tickets = [...d.tickets, ...localOnly];
              saveSoc();
              renderSocialHub();
            }
          }
        } catch {}
      };

      const socModal = document.getElementById('socialHubModal');
      const openSocModal = () => { if (socModal) { renderSocialHub(); syncPriorityTicketsFromServer(); socModal.classList.add('open'); } };
      ['btnToolOpenSocial', 'btnFooterSocial'].forEach(id => { document.getElementById(id)?.addEventListener('click', openSocModal); });
      document.getElementById('btnCloseSocialModal')?.addEventListener('click', () => socModal.classList.remove('open'));
      document.querySelectorAll('#socialHubTabs .cal-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#socialHubTabs .cal-tab').forEach(x => x.classList.remove('active'));
          btn.classList.add('active');
          const tab = btn.dataset.soctab;
          document.getElementById('socialIdeasPane').style.display = tab === 'ideas' ? 'block' : 'none';
          document.getElementById('socialMindsPane').style.display = tab === 'minds' ? 'block' : 'none';
          document.getElementById('socialContestsPane').style.display = tab === 'contests' ? 'block' : 'none';
          document.getElementById('socialSupportPane').style.display = tab === 'support' ? 'block' : 'none';
          if (tab === 'support') syncPriorityTicketsFromServer();
        });
      });
      document.getElementById('btnSocPostIdea')?.addEventListener('click', () => {
        const title = document.getElementById('socIdeaTitle')?.value.trim();
        const bias = document.getElementById('socIdeaBias')?.value || 'LONG';
        const body = document.getElementById('socIdeaBody')?.value.trim();
        if (!title) return;
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        socStore.ideas.unshift({ id: Date.now(), sym: (ch && ch.symbol) || 'BTCUSDT', title, bias, body: body || 'Published from ChartPhisher Pro.', votes: 1, comments: [] });
        document.getElementById('socIdeaTitle').value = ''; document.getElementById('socIdeaBody').value = '';
        saveSoc(); renderSocialHub();
      });
      document.getElementById('btnSocPostMind')?.addEventListener('click', () => {
        const inp = document.getElementById('socMindInput');
        if (!inp || !inp.value.trim()) return;
        socStore.minds.unshift({ txt: inp.value.trim(), ts: new Date().toLocaleTimeString() });
        inp.value = ''; saveSoc(); renderSocialHub();
      });
      document.getElementById('btnSocCreateContest')?.addEventListener('click', () => {
        const name = document.getElementById('socContestName')?.value.trim();
        const vis = document.getElementById('socContestVis')?.value || 'Public';
        const prize = document.getElementById('socContestPrize')?.value.trim() || 'Bragging Rights';
        if (!name) return;
        socStore.contests.unshift({ name, vis, prize, joined: true, leader: 'You (0.0%)' });
        document.getElementById('socContestName').value = ''; document.getElementById('socContestPrize').value = '';
        saveSoc(); renderSocialHub();
      });
      document.getElementById('btnSocSaveProfile')?.addEventListener('click', () => {
        socStore.profile = {
          badge: document.getElementById('socProfileBadge')?.value || 'ULTIMATE ★',
          web: document.getElementById('socProfileWeb')?.value || '',
          sig: document.getElementById('socProfileSig')?.value || ''
        };
        saveSoc(); alert('Profile badge & signature saved!');
      });
      document.getElementById('btnSocSubmitTicket')?.addEventListener('click', async () => {
        const subEl = document.getElementById('socSupSubject');
        const msgEl = document.getElementById('socSupMsg');
        const btn = document.getElementById('btnSocSubmitTicket');
        const sub = subEl?.value.trim() || '';
        const msg = msgEl?.value.trim() || '';
        if (!sub || !msg) return alert('Enter subject & description.');
        if (btn) btn.textContent = 'Submitting...';
        try {
          const tok = localStorage.getItem('cp_auth_token') || '';
          const res = await fetch('/api/support/tickets', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(tok ? { 'x-auth-token': tok } : {})
            },
            body: JSON.stringify({ subject: sub, message: msg })
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data && data.ok && data.ticket) {
            socStore.tickets.unshift(data.ticket);
          } else {
            socStore.tickets.unshift({ id: 'CP-PRI-' + Math.floor(1000 + Math.random() * 9000), subject: sub, sla: '15m Priority Response', status: 'Priority Queue Open' });
          }
        } catch {
          socStore.tickets.unshift({ id: 'CP-PRI-' + Math.floor(1000 + Math.random() * 9000), subject: sub, sla: '15m Priority Response', status: 'Priority Queue Open' });
        } finally {
          if (btn) btn.textContent = 'Submit Priority Ticket';
        }
        if (subEl) subEl.value = '';
        if (msgEl) msgEl.value = '';
        saveSoc(); renderSocialHub();
      });
    })();
