    class ChartInstance {
      constructor(index, cellEl) {
        this.index = index;
        this.cellEl = cellEl;
        this.canvas = cellEl.querySelector('canvas.main-canvas');
        this.ctx = this.canvas.getContext('2d');
        const ovEl = cellEl.querySelector('canvas.overlay-canvas');
        this.overlayCanvas = (ovEl && typeof ovEl.getContext === 'function') ? ovEl : null;
        this.overlayCtx = this.overlayCanvas ? this.overlayCanvas.getContext('2d') : null;
        this._mainDrawnBaseKey = null;
        this.watermark = cellEl.querySelector('.cell-watermark');
        this.compareLegendEl = document.createElement('div');
        this.compareLegendEl.className = 'chart-compare-legend';
        cellEl.appendChild(this.compareLegendEl);
        this.legendEl = cellEl.querySelector('.cell-legend');
        this.legend = {
          o: cellEl.querySelector('.leg-o'),
          h: cellEl.querySelector('.leg-h'),
          l: cellEl.querySelector('.leg-l'),
          c: cellEl.querySelector('.leg-c'),
          v: cellEl.querySelector('.leg-v'),
          vWrap: cellEl.querySelector('.leg-v-wrap'),
          chg: cellEl.querySelector('.leg-chg')
        };
        this.symbolSelect = cellEl.querySelector('.cell-select');
        this.tfBadge = cellEl.querySelector('.cell-tf-badge');
        this.symbolTitle = cellEl.querySelector('.cell-symbol-title');
        this.symbolIcon = cellEl.querySelector('.cell-symbol-icon');
        this.cornerBrand = cellEl.querySelector('.chart-corner-brand');
        if (this.cornerBrand) {
          this.cornerBrand.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof setMode === 'function') setMode('home');
          });
        }
        this.cornerSettingsBtn = document.createElement('button');
        this.cornerSettingsBtn.type = 'button';
        this.cornerSettingsBtn.className = 'chart-corner-settings-btn';
        this.cornerSettingsBtn.title = 'Chart Settings';
        this.cornerSettingsBtn.setAttribute('aria-label', 'Chart Settings');
        this.cornerSettingsBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
        this.cornerSettingsBtn.addEventListener('mousedown', (e) => e.stopPropagation());
        this.cornerSettingsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof setActiveChart === 'function') setActiveChart(this.index);
          if (typeof openChartSettingsModal === 'function') openChartSettingsModal();
        });
        cellEl.appendChild(this.cornerSettingsBtn);
        if (this.symbolTitle) {
          this.symbolTitle.title = 'Click to change symbol for this chart';
          this.symbolTitle.addEventListener('click', (e) => {
            e.stopPropagation();
            setActiveChart(this.index);
            if (app.mode === 'csv' && this.symbolSelect) {
              this.symbolSelect.style.display = 'inline-block';
              this.symbolSelect.focus();
            } else {
              const drop = document.getElementById('cryptoDropdown');
              const input = document.getElementById('cryptoSearchInput');
              if (drop) {
                drop.classList.add('open');
                if (typeof populateCryptoDropdown === 'function') populateCryptoDropdown();
                if (input) {
                  input.focus();
                  input.select();
                }
              }
            }
          });
        }

        this.symbol = null;
        this.timeframe = 15;
        this.chartType = 'candles';
        this.scaleMode = 'linear'; // 'linear' | 'log' | 'percent'
        this.compareSymbols = [];
        this.backtestSignals = [];
        this.candles = [];

        // Viewport (negative scrollOffset creates open right margin up to halfway+)
        this.candleWidth = 8;
        this.candleGap = 2.5;
        this.scrollOffset = -18;
        this.isDragging = false;
        this.dragStartX = 0;
        this.dragStartY = 0;
        this.dragStartOffset = 0;
        this.dragStartMinT = 0;
        this.dragStartMaxT = 100;

        // TradingView-style Price Axis (ns-resize) & Time Axis (ew-resize) Drag State
        this.autoPriceScale = true;
        this.manualMinT = null;
        this.manualMaxT = null;
        this.isDraggingPriceAxis = false;
        this.isDraggingTimeAxis = false;
        this.axisDragStartX = 0;
        this.axisDragStartY = 0;
        this.axisDragStartWidth = 8;
        this.axisDragStartMinT = 0;
        this.axisDragStartMaxT = 100;

        this.mouseX = -1;
        this.mouseY = -1;
        this.hoverCandle = null;
        this.hoverCandleIndex = -1;
        this.syncedTs = null;
        this.syncedPrice = null;
        this.syncedSymbol = null;
        this.scaleBasePrice = 100;
        this.minT = 0;
        this.maxT = 100;
        this.minP = 0;
        this.maxP = 100;

        this.indicators = {
          ohlc: true,
          hGrid: false,
          vGrid: false,
          crosshair: true,
          sma20: false,
          sma50: false,
          ema9: false,
          ema21: false,
          ema200: false,
          bollinger: false,
          vwap: false,
          supertrend: false,
          pivots: false,
          rsi: false,
          macd: false,
          stochRsi: false,
          atr: false,
          volume: false,
          smc: false,
          candlePatterns: false,
          optProfile: false,
          expectedMove: false,
          vpvr: false,
          mtf: false,
          tpo: false,
          footprint: false,
          autoFib: false,
          ichimoku: false,
          donchian: false,
          keltner: false,
          psar: false,
          indOnInd: false,
          stoch: false,
          cci: false,
          willr: false,
          adx: false,
          obv: false,
          cmf: false,
          dividendAdjusted: false,
          finPane: false
        };

        this.indConfig = {
          sma1: 20,
          sma1Color: '#f59e0b',
          sma2: 50,
          sma2Color: '#3b82f6',
          ema1: 9,
          ema1Color: '#a855f7',
          ema2: 21,
          ema2Color: '#06b6d4',
          ema3: 200,
          ema3Color: '#e11d48',
          bbPeriod: 20,
          bbMult: 2,
          stPeriod: 10,
          stMult: 3,
          rsiPeriod: 14,
          macdFast: 12,
          macdSlow: 26,
          macdSignal: 9,
          stochRsiPeriod: 14,
          atrPeriod: 14
        };

        this.proIndicators = new Set();
        this.drawings = [];
        this.tempDrawing = null;
        this.selectedDrawing = null;
        this.movableDrawing = null;
        this.hoveredDrawing = null;
        this.draggingDrawingHandle = null;
        this.draggingDrawingBody = null;
        this._posHandleBoxes = [];
        this._posBodyBoxes = [];
        this._drawHandleBoxes = [];
        this.draggingPaperLine = null;
        this._econHitBoxes = [];
        this._subPaneButtons = [];
        this.draggingSubPane = null;
        this.subPaneOrder = [];
        this.subPaneHeights = {};
        try {
          const savedOrd = JSON.parse(localStorage.getItem('cp_subpane_order_' + this.index) || '[]');
          if (Array.isArray(savedOrd)) this.subPaneOrder = savedOrd;
          const savedH = JSON.parse(localStorage.getItem('cp_subpane_heights_' + this.index) || '{}');
          if (savedH && typeof savedH === 'object') this.subPaneHeights = savedH;
        } catch {}

        this.width = 0;
        this.height = 0;
        this.dpr = window.devicePixelRatio || 1;
        this.priceScaleWidth = 65;
        this.timeScaleHeight = 24;

        this.initEvents();
        this.initFloatingNavEvents();
      }

      initEvents() {
        this.cellEl.addEventListener('mousedown', () => setActiveChart(this.index));

        if (this.symbolSelect) {
          this.symbolSelect.addEventListener('change', e => {
            this.setSymbol(e.target.value);
          });
        }

        if (this.tfBadge) {
          this.tfBadge.addEventListener('click', e => {
            e.stopPropagation();
            setActiveChart(this.index);
            const tfOrder = [1, 5, 15, 30, 60, 240, 1440, 10080];
            const nextIdx = (tfOrder.indexOf(this.timeframe) + 1) % tfOrder.length;
            this.setTimeframe(tfOrder[nextIdx]);
          });
        }

        const canvas = this.canvas;
        canvas.addEventListener('mousemove', e => this.onMouseMove(e));
        canvas.addEventListener('mousedown', e => this.onMouseDown(e));
        canvas.addEventListener('dblclick', e => this.onDoubleClick(e));
        window.addEventListener('mousemove', e => {
          if (this.isDraggingPriceAxis || this.isDraggingTimeAxis) {
            this.handleAxisDrag(e);
          }
        });
        canvas.addEventListener('contextmenu', e => {
          if (typeof openChartContextMenu === 'function') openChartContextMenu(e, this);
        });
        canvas.addEventListener('mouseleave', () => this.onMouseLeave());
        canvas.addEventListener('wheel', e => this.onWheel(e), { passive: false });
        canvas.addEventListener('touchstart', e => this.onTouchStart(e), { passive: false });
        canvas.addEventListener('touchmove', e => this.onTouchMove(e), { passive: false });
        canvas.addEventListener('touchend', e => this.onTouchEnd(e), { passive: false });
        canvas.addEventListener('touchcancel', e => this.onTouchEnd(e), { passive: false });

        window.addEventListener('mouseup', () => {
          if (this.tempDrawing && (this.tempDrawing.type === 'brush' || this.tempDrawing.type === 'highlighter') && this.tempDrawing.isPainting) {
            if (this.tempDrawing.pts && this.tempDrawing.pts.length >= 2) {
              this.drawings.push({ type: this.tempDrawing.type, pts: this.tempDrawing.pts });
              if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
            }
            this.tempDrawing = null;
            if (!app.stayInDrawingMode && typeof setActiveTool === 'function') setActiveTool(app.activeCursorTool || 'cursor');
            this.render();
          } else if (this.tempDrawing && this.tempDrawing.type === 'zoom' && this.tempDrawing.isZoomDragging) {
            const dx = Math.abs((this.tempDrawing.currentX ?? this.tempDrawing.startX) - this.tempDrawing.startX);
            const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
            const total = activeCandles.length;
            const chartW = Math.max(100, this.width - this.priceScaleWidth);
            if (dx >= 14 && total > 0 && this.tempDrawing.start && this.tempDrawing.current) {
              const ci1 = Math.min(this.tempDrawing.start.ci, this.tempDrawing.current.ci);
              const ci2 = Math.max(this.tempDrawing.start.ci, this.tempDrawing.current.ci);
              const spanBars = Math.max(4, Math.ceil(ci2 - ci1) + 1);
              const targetStep = chartW / spanBars;
              const gapRatio = targetStep >= 5 ? 0.24 : 0;
              this.candleWidth = Math.max(2, Math.min(50, targetStep * (1 - gapRatio)));
              this.candleGap = this.candleWidth >= 3 ? Math.max(1, targetStep * gapRatio) : 0;
              const minScroll = this.getMinScroll(chartW, targetStep);
              const maxScroll = Math.max(0, total - 2);
              this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, Math.round(total - 1 - ci2)));
            } else {
              this.zoomChart(1.35);
            }
            this.tempDrawing = null;
            setActiveTool('cursor');
            this.render();
          }
          if (this.draggingPaperLine) {
            this.draggingPaperLine = null;
            document.body.style.cursor = '';
            if (typeof window.__commitPaperDrag === 'function') window.__commitPaperDrag();
            this.updateAxisCursor();
          }
          if (this.draggingDrawingHandle || this.draggingDrawingBody) {
            this.draggingDrawingHandle = null;
            this.draggingDrawingBody = null;
            document.body.style.cursor = '';
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
            this.updateAxisCursor();
            this.render();
          }
          if (this.draggingSubPane) {
            this.draggingSubPane = null;
            document.body.style.cursor = '';
            this.saveSubPanePrefs();
            this.updateAxisCursor();
            this.render();
          }
          if (this.isDragging || this.isDraggingPriceAxis || this.isDraggingTimeAxis) {
            this.isDragging = false;
            this.isDraggingPriceAxis = false;
            this.isDraggingTimeAxis = false;
            document.body.style.cursor = '';
            this.updateAxisCursor();
          }
        });
      }

      initFloatingNavEvents() {
        const nav = this.cellEl.querySelector('.cell-floating-nav');
        if (!nav) return;
        this.floatingNav = nav;

        nav.addEventListener('mouseenter', () => nav.classList.add('is-visible'));
        nav.addEventListener('mouseleave', () => nav.classList.remove('is-visible'));

        this.btnZoomOut = nav.querySelector('.btn-zoom-out');
        this.btnZoomIn = nav.querySelector('.btn-zoom-in');
        this.btnMaximize = nav.querySelector('.btn-maximize');
        this.btnPanLeft = nav.querySelector('.btn-pan-left');
        this.btnPanRight = nav.querySelector('.btn-pan-right');
        this.btnReset = nav.querySelector('.btn-reset-view');

        if (this.btnZoomOut) {
          this.setupHoldButton(this.btnZoomOut, () => this.zoomChart(0.88));
        }

        if (this.btnZoomIn) {
          this.setupHoldButton(this.btnZoomIn, () => this.zoomChart(1.14));
        }

        if (this.btnMaximize) {
          this.btnMaximize.addEventListener('click', e => {
            e.stopPropagation();
            this.toggleMaximize();
          });
        }

        if (this.btnPanLeft) {
          this.setupHoldButton(this.btnPanLeft, () => this.scrollBy(4));
        }

        if (this.btnPanRight) {
          this.setupHoldButton(this.btnPanRight, () => this.scrollBy(-4));
        }

        if (this.btnReset) {
          this.btnReset.addEventListener('click', e => {
            e.stopPropagation();
            this.resetView();
          });
        }
      }

      zoomChart(zoomFactor) {
        if (!this.candles || this.candles.length === 0) return;
        const chartW = this.width - this.priceScaleWidth;
        const total = this.candles.length;
        const maxScroll = Math.max(0, total - 2);

        const oldStep = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        const newWidth = Math.max(1.0, Math.min(60, this.candleWidth * zoomFactor));

        if (Math.abs(newWidth - this.candleWidth) > 0.001) {
          const mouseX = chartW / 2;
          const newGap = newWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
          const newStep = newWidth + newGap;

          const minScroll = this.getMinScroll(chartW, newStep);
          const canvasChartW = chartW;
          const candleOffset = (canvasChartW - mouseX) / Math.max(0.001, oldStep);
          const newCandleOffset = (canvasChartW - mouseX) / Math.max(0.001, newStep);

          this.candleWidth = newWidth;
          this.candleGap = newGap;

          this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset + Math.round(candleOffset - newCandleOffset)));
          this.render();
        }
      }

      toggleMaximize() {
        if (app.prevLayout) {
          // Return to the previous grid layout
          const returnLayout = app.prevLayout;
          app.prevLayout = null;
          app.maximizedCellIndex = -1;
          setLayout(returnLayout);
        } else if (app.layout !== '1') {
          // Navigate to single-chart page (layout-1) with this cell full-screen
          app.prevLayout = app.layout;
          app.maximizedCellIndex = this.index;
          setLayout('1', this.index);
        }
      }

      updateFloatingNav() {
        if (!this.floatingNav) return;

        // Maximize / Restore button:
        // Case 1: In multi-cell grid (app.layout !== '1') -> show Maximize icon [ ⛶ ]
        // Case 2: Maximized to layout-1 from grid (app.prevLayout) -> show Restore / Back-to-grid icon [ ⤓ ]
        if (this.btnMaximize) {
          const isGrid = (app.layout && app.layout !== '1');
          const isMaxedFromGrid = (app.prevLayout && app.maximizedCellIndex === this.index);

          if (isGrid) {
            this.btnMaximize.style.display = 'inline-flex';
            this.btnMaximize.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6V3h3M13 10v3h-3M13 3l-4 4M3 13l4-4"/></svg>';
            this.btnMaximize.title = 'Maximize chart (Double-click)';
          } else if (isMaxedFromGrid) {
            this.btnMaximize.style.display = 'inline-flex';
            this.btnMaximize.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v3H3M10 13v-3h3M6 6L2 2M10 10l4 4"/></svg>';
            this.btnMaximize.title = `Back to Grid (${app.prevLayout} charts) [Esc]`;
          } else {
            this.btnMaximize.style.display = 'none';
          }
        }

        // Reset button: visible when chart is shifted or zoomed away from default ("jab chart idhar udhar ho jaye reset ka icon de")
        if (this.btnReset) {
          const isShifted = this.scrollOffset > 0 || Math.abs(this.candleWidth - 8) > 0.5 || !this.autoPriceScale;
          this.btnReset.style.display = isShifted ? 'inline-flex' : 'none';
        }
      }

      setupHoldButton(btn, callback) {
        let interval = null;
        const start = e => {
          e.stopPropagation();
          callback();
          interval = setInterval(callback, 65);
        };
        const stop = () => {
          if (interval) { clearInterval(interval); interval = null; }
        };
        btn.addEventListener('mousedown', start);
        btn.addEventListener('mouseup', stop);
        btn.addEventListener('mouseleave', stop);
      }

      getVisibleCount() {
        const chartW = this.width - this.priceScaleWidth;
        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        return Math.min(this.candles.length, Math.ceil(chartW / Math.max(0.001, step)));
      }

      zoomOut() {
        const chartW = this.width - this.priceScaleWidth;
        const minW = Math.max(0.0001, (chartW / Math.max(1, this.candles.length)) * 0.95);
        const newWidth = Math.max(minW, this.candleWidth * 0.75);
        this.candleWidth = newWidth;
        this.candleGap = this.candleWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
        this.render();
      }

      zoomIn() {
        const newWidth = Math.min(80, this.candleWidth * 1.35);
        this.candleWidth = newWidth;
        this.candleGap = this.candleWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
        this.render();
      }

      fitAllAvailableBars() {
        const chartW = this.width - this.priceScaleWidth;
        const total = this.candles.length;
        if (total === 0) return;
        this.candleWidth = Math.max(1.0, chartW / total);
        this.candleGap = this.candleWidth >= 3 ? Math.max(1, this.candleWidth * 0.25) : 0;
        this.scrollOffset = 0;
        this.render();
      }

      scrollBy(delta) {
        const minScroll = this.getMinScroll();
        const maxScroll = Math.max(0, this.candles.length - 2);
        this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset + delta));
        this.render();
      }


      updateHeaderSymbol(sym) {
        if (!sym) sym = this.symbol || app.binanceCrypto || 'BTCUSDT';
        this.symbol = sym;
        const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(sym) : (typeof formatSymbol === 'function' ? formatSymbol(sym) : sym);
        if (this.symbolTitle) {
          this.symbolTitle.innerText = disp;
          this.symbolTitle.style.display = 'inline-block';
        }
        if (this.symbolIcon) {
          this.symbolIcon.style.display = 'none';
        }
        if (this.symbolSelect) {
          const hasOpt = Array.from(this.symbolSelect.options).some(o => o.value === sym);
          if (!hasOpt) {
            const opt = document.createElement('option');
            opt.value = sym;
            opt.innerText = disp;
            this.symbolSelect.appendChild(opt);
          }
          this.symbolSelect.value = sym;
        }
        if (this.tfBadge) {
          this.tfBadge.innerText = this.formatTFLabel();
        }
        if (this.watermark) {
          this.watermark.innerText = `${disp} ${this.formatTFLabel()}`;
        }
      }

      resetView() {
        this.candleWidth = 8;
        this.candleGap = 2.5;
        this.scrollOffset = this.getDefaultRightShiftOffset();
        this.scrollAccum = 0;
        this.autoPriceScale = true;
        this.manualMinT = null;
        this.manualMaxT = null;
        this.render();
      }

      setSymbol(sym) {
        if (!sym || !app.datasets[sym]) return;
        this.symbol = sym;
        if (app.replay) {
          app.replay.currentTs = null;
          if (typeof pauseReplay === 'function') pauseReplay();
        }
        if (app.datasetNativeTimeframes && app.datasetNativeTimeframes[sym]) {
          this.timeframe = app.datasetNativeTimeframes[sym];
        }
        this.updateHeaderSymbol(sym);
        if (this.tfBadge) this.tfBadge.innerText = this.formatTFLabel();
        const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(sym) : formatSymbol(sym);
        this.watermark.innerText = `${disp} ${this.formatTFLabel()}`;
        if (typeof loadDrawingsForChart === 'function') loadDrawingsForChart(this);
        this.updateCandles();
        if (app.activeChartIndex === this.index) updateTopToolbarActiveChart();
      }

      setTimeframe(tf) {
        this.timeframe = tf;
        this._userCustomTf = true;
        if (this.tfBadge) {
          this.tfBadge.innerText = this.formatTFLabel();
        }
        const disp = this.symbol ? ((typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(this.symbol) : formatSymbol(this.symbol)) : '--';
        this.watermark.innerText = `${disp} ${this.formatTFLabel()}`;
        if (app.mode === 'market' && this.symbol) {
          if (typeof loadMarketSymbol === 'function') {
            loadMarketSymbol(this.symbol, tf, this.index);
          if (typeof refreshChartCompareSymbols === 'function') refreshChartCompareSymbols(this);
          } else {
            const interval = tfToBinanceInterval(tf);
            loadBinanceKlines(this.symbol, interval, this.index);
          }
        } else if (this.symbol) {
          this.updateCandles();
        }
        if (app.activeChartIndex === this.index) {
          updateTopToolbarActiveChart();
          if (typeof saveUserProfile === 'function') saveUserProfile();
        }
      }

      formatTFLabel() {
        if (this.tickBarsMode && this.tickBarsCount) return `${this.tickBarsCount}T`;
        if (this.timeframe >= 43200) return `${Math.round(this.timeframe / 43200)}M`;
        if (this.timeframe >= 10080) return `${Math.round(this.timeframe / 10080)}W`;
        if (this.timeframe >= 1440) return `${Math.round(this.timeframe / 1440)}D`;
        if (this.timeframe >= 60) return `${Math.round(this.timeframe / 60)}h`;
        if (this.timeframe < 1) return `${Math.max(1, Math.round(this.timeframe * 60))}s`;
        return `${Number(this.timeframe).toFixed(2).replace(/\.00$/, '')}m`;
      }

      updateCandles() {
        if (!this.symbol || !app.datasets[this.symbol]) {
          this.candles = [];
          this.cellEl.classList.remove('has-candles');
          if (this.watermark) this.watermark.innerText = '';
          this.render();
          return;
        }
        const raw = app.datasets[this.symbol];
        const nativeTf = (app.datasetNativeTimeframes && app.datasetNativeTimeframes[this.symbol]) || 15;
        const cacheKey = `${this.symbol}_${this.timeframe}`;
        if (!app.resampledCache[cacheKey]) {
          if (this.timeframe === nativeTf) {
            app.resampledCache[cacheKey] = raw;
          } else if (this.timeframe > nativeTf) {
            app.resampledCache[cacheKey] = resampleData(raw, this.timeframe);
          } else {
            app.resampledCache[cacheKey] = raw;
          }
        }
        this.candles = app.resampledCache[cacheKey];
        if (this.candles && this.candles.length > 0) {
          if (this.watermark) this.watermark.innerText = '';
          this.cellEl.classList.add('has-candles');
        } else {
          this.cellEl.classList.remove('has-candles');
        }
        this.scrollOffset = this.getDefaultRightShiftOffset();
        this.rebindDrawings();
        this.render();
      }

      getBarIntervalSec(candleList = null) {
        const list = candleList || this.candles;
        if (list && list.length >= 2) {
          let minPos = Infinity;
          const start = Math.max(1, list.length - 60);
          for (let i = start; i < list.length; i++) {
            const diff = Number(list[i][0]) - Number(list[i - 1][0]);
            if (diff > 0 && diff < minPos) minPos = diff;
          }
          if (Number.isFinite(minPos) && minPos > 0) return minPos;
        }
        return Math.max(1, (Number(this.timeframe) || 15) * 60);
      }

      ciToTimestamp(ci, candleList = null) {
        const list = candleList || this.candles;
        if (!list || list.length === 0 || !Number.isFinite(ci)) return 0;
        const barSec = this.getBarIntervalSec(list);
        const lastIdx = list.length - 1;
        if (ci <= 0) return Math.round(list[0][0] + ci * barSec);
        if (ci >= lastIdx) return Math.round(list[lastIdx][0] + (ci - lastIdx) * barSec);
        const baseIdx = Math.floor(ci);
        const frac = ci - baseIdx;
        if (frac < 1e-6) return list[baseIdx][0];
        const t0 = list[baseIdx][0];
        const t1 = list[baseIdx + 1][0];
        return Math.round(t0 + frac * (t1 - t0));
      }

      getTsCandleIndex(ts, candleList = null) {
        const list = candleList || this.candles;
        if (!list || list.length === 0 || !ts) return NaN;
        const barSec = this.getBarIntervalSec(list);
        if (ts < list[0][0]) {
          return (ts - list[0][0]) / barSec;
        }
        if (ts === list[0][0]) return 0;
        const lastIdx = list.length - 1;
        if (ts > list[lastIdx][0]) {
          return lastIdx + (ts - list[lastIdx][0]) / barSec;
        }
        if (ts === list[lastIdx][0]) return lastIdx;

        let low = 0, high = lastIdx;
        let ans = 0;
        while (low <= high) {
          const mid = (low + high) >> 1;
          if (list[mid][0] === ts) return mid;
          if (list[mid][0] < ts) {
            ans = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
        if (ans < lastIdx) {
          const t0 = list[ans][0];
          const t1 = list[ans + 1][0];
          const frac = (t1 > t0) ? (ts - t0) / (t1 - t0) : 0;
          return ans + Math.max(0, Math.min(1, frac));
        }
        return ans;
      }


      getActiveCandles(ignoreReplay = false) {
        if (!this.candles || this.candles.length === 0) return [];
        if (ignoreReplay || !app.replay || !app.replay.active || !app.replay.currentTs) {
          return this.candles;
        }

        const currentTs = app.replay.currentTs;
        const raw = this.symbol && app.datasets[this.symbol];
        const nativeTf = (app.datasetNativeTimeframes && app.datasetNativeTimeframes[this.symbol]) || 15;

        // Higher timeframe dynamic forming
        if (raw && raw.length > 0 && this.timeframe > nativeTf) {
          let low = 0, high = raw.length - 1, endIdx = -1;
          while (low <= high) {
            const mid = (low + high) >> 1;
            if (raw[mid][0] <= currentTs) {
              endIdx = mid;
              low = mid + 1;
            } else {
              high = mid - 1;
            }
          }
          if (endIdx === -1) return [];
          const rawSliced = raw.slice(0, endIdx + 1);
          return resampleData(rawSliced, this.timeframe);
        }

        // Same or native timeframe: binary search up to currentTs
        let low = 0, high = this.candles.length - 1, endIdx = -1;
        while (low <= high) {
          const mid = (low + high) >> 1;
          if (this.candles[mid][0] <= currentTs) {
            endIdx = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
        if (endIdx === -1) return [];
        return this.candles.slice(0, endIdx + 1);
      }

      rebindDrawings() {
        if (!this.drawings || this.drawings.length === 0 || !this.candles || this.candles.length === 0) return;
        this.drawings.forEach(d => {
          if (d.point && d.point.ts) {
            const idx = this.getTsCandleIndex(d.point.ts);
            if (Number.isFinite(idx)) d.point.ci = idx;
          }
          if (d.start && d.start.ts) {
            const idx = this.getTsCandleIndex(d.start.ts);
            if (Number.isFinite(idx)) d.start.ci = idx;
          }
          if (d.end && d.end.ts) {
            const idx = this.getTsCandleIndex(d.end.ts);
            if (Number.isFinite(idx)) d.end.ci = idx;
          }
          if (Array.isArray(d.pts)) {
            d.pts.forEach(pt => {
              if (pt && pt.ts) {
                const idx = this.getTsCandleIndex(pt.ts);
                if (Number.isFinite(idx)) pt.ci = idx;
              }
            });
          }
        });
      }

      getMinScroll(canvasChartW = (this.width - this.priceScaleWidth), step = (this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0))) {
        const usableW = Math.max(200, canvasChartW || 600);
        const s = Math.max(0.5, step || 10.5);
        return -Math.max(12, Math.floor((usableW * 0.78) / s));
      }

      getDefaultRightShiftOffset() {
        const step = Math.max(1, this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0));
        const canvasChartW = Math.max(300, (this.width || window.innerWidth || 1000) - this.priceScaleWidth);
        return -Math.max(10, Math.floor((canvasChartW * 0.45) / step));
      }

      xToCandleIndex(x) {
        const canvasChartW = this.width - this.priceScaleWidth;
        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        const candles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const total = candles.length;
        if (total === 0) return 0;
        const minScroll = this.getMinScroll(canvasChartW, step);
        const maxScroll = Math.max(0, total - 2);
        const scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset));
        const plotRightX = scrollOffset < 0 ? Math.max(80, canvasChartW - (-scrollOffset) * step) : canvasChartW;
        const endIndex = Math.min(total - 1, total - 1 - Math.max(0, scrollOffset));
        return endIndex - (plotRightX - x) / Math.max(0.001, step) + 0.5;
      }

      candleIndexToX(ci) {
        const canvasChartW = this.width - this.priceScaleWidth;
        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        const candles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const total = candles.length;
        if (total === 0) return 0;
        const minScroll = this.getMinScroll(canvasChartW, step);
        const maxScroll = Math.max(0, total - 2);
        const scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset));
        const plotRightX = scrollOffset < 0 ? Math.max(80, canvasChartW - (-scrollOffset) * step) : canvasChartW;
        const endIndex = Math.min(total - 1, total - 1 - Math.max(0, scrollOffset));
        return plotRightX - (endIndex - ci + 0.5) * step;
      }

      resize() {
        const wrap = this.cellEl.querySelector('.canvas-wrap');
        const rect = wrap.getBoundingClientRect();
        this.width = Math.floor(rect.width);
        this.height = Math.floor(rect.height);
        this.dpr = Math.max(1, window.devicePixelRatio || 1);

        this.canvas.width = Math.round(this.width * this.dpr);
        this.canvas.height = Math.round(this.height * this.dpr);
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';

        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this._baseKey = null;
        this._mainDrawnBaseKey = null;
        if (this.overlayCanvas && this.overlayCtx) {
          this.overlayCanvas.width = Math.round(this.width * this.dpr);
          this.overlayCanvas.height = Math.round(this.height * this.dpr);
          this.overlayCanvas.style.width = this.width + 'px';
          this.overlayCanvas.style.height = this.height + 'px';
          this.overlayCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        }
        this.render();
      }

      getSnapPoint(mouseX, mouseY, activeCandles) {
        const clampedY = Math.max(0, Math.min(this.chartH || this.height, mouseY));
        const rawCi = this.xToCandleIndex(mouseX);
        const list = activeCandles || [];
        const rounded = Math.round(rawCi);
        const roundIdx = (list.length > 0 && rounded >= 0 && rounded < list.length) ? rounded : -1;
        const c = roundIdx >= 0 ? list[roundIdx] : null;
        const ci = c ? roundIdx : rawCi;
        const ts = c ? c[0] : this.ciToTimestamp(rawCi, list);
        let price = this.yToPrice(clampedY);
        let finalY = clampedY;
        let snapped = false;

        if (app.magnetMode && c) {
          const candidates = [c[1], c[2], c[3], c[4]];
          let bestDist = Infinity;
          let bestVal = price;
          for (let i = 0; i < candidates.length; i++) {
            const val = candidates[i];
            if (typeof val !== 'number' || isNaN(val)) continue;
            const cy = this.priceToY(val);
            const dist = Math.abs(cy - clampedY);
            if (dist < bestDist) {
              bestDist = dist;
              bestVal = val;
              finalY = cy;
            }
          }
          price = bestVal;
          snapped = true;
        }
        return { ts, price, ci, mouseX, mouseY: finalY, snapped };
      }

      saveSubPanePrefs() {
        try {
          localStorage.setItem('cp_subpane_order_' + this.index, JSON.stringify(this.subPaneOrder || []));
          localStorage.setItem('cp_subpane_heights_' + this.index, JSON.stringify(this.subPaneHeights || {}));
        } catch {}
      }

      findSubPaneButtonAt(mx, my) {
        if (!Array.isArray(this._subPaneButtons)) return null;
        return this._subPaneButtons.find(b => mx >= b.x1 && mx <= b.x2 && my >= b.y1 && my <= b.y2) || null;
      }

      findSubPaneBorderAt(mx, my) {
        if (!Array.isArray(this.subPanes) || this.subPanes.length === 0) return null;
        const maxX = Math.max(0, this.width);
        if (mx < 0 || mx > maxX) return null;
        for (let i = 0; i < this.subPanes.length; i++) {
          const pane = this.subPanes[i];
          if (Math.abs(my - pane.top) <= 5) {
            return { idx: i, pane, prevPane: i > 0 ? this.subPanes[i - 1] : null };
          }
        }
        return null;
      }

      moveSubPaneKey(key, delta) {
        if (!Array.isArray(this.subPaneOrder) || this.subPaneOrder.length < 2) return;
        const idx = this.subPaneOrder.indexOf(key);
        const nextIdx = idx + delta;
        if (idx < 0 || nextIdx < 0 || nextIdx >= this.subPaneOrder.length) return;
        const tmp = this.subPaneOrder[idx];
        this.subPaneOrder[idx] = this.subPaneOrder[nextIdx];
        this.subPaneOrder[nextIdx] = tmp;
        this.saveSubPanePrefs();
        this.render();
      }

      closeSubPaneKey(key) {
        if (key === 'pineSub') {
          this.customPlot = null;
        } else if (key.startsWith('pro:')) {
          const pid = key.slice(4);
          if (this.proIndicators) this.proIndicators.delete(pid);
        } else if (this.indicators && Object.prototype.hasOwnProperty.call(this.indicators, key)) {
          this.indicators[key] = false;
        }
        delete this.subPaneHeights[key];
        this.subPaneOrder = (this.subPaneOrder || []).filter(k => k !== key);
        this.saveSubPanePrefs();
        if (typeof syncIndicatorsModalFromChart === 'function') syncIndicatorsModalFromChart(this);
        this.render();
      }

      getAxisZone(mx, my) {
        const chartW = this.width - this.priceScaleWidth;
        const axisTopY = this.height - this.timeScaleHeight;
        if (mx >= chartW && mx <= this.width && my >= 0 && my < axisTopY) return 'price';
        if (mx >= 0 && mx < chartW && my >= axisTopY && my <= this.height) return 'time';
        return 'chart';
      }

      updateAxisCursor() {
        if (this.draggingSubPane) {
          this.canvas.style.cursor = 'ns-resize';
          return;
        }
        if (this.findSubPaneButtonAt(this.mouseX, this.mouseY)) {
          this.canvas.style.cursor = 'pointer';
          return;
        }
        if (this.findSubPaneBorderAt(this.mouseX, this.mouseY)) {
          this.canvas.style.cursor = 'ns-resize';
          return;
        }
        if (this.isDraggingPriceAxis) {
          this.canvas.style.cursor = 'ns-resize';
          return;
        }
        if (this.isDraggingTimeAxis) {
          this.canvas.style.cursor = 'ew-resize';
          return;
        }
        if (this.isDragging) {
          this.canvas.style.cursor = 'grabbing';
          return;
        }
        if (typeof isCursorTool === 'function' ? isCursorTool(app.activeTool) : app.activeTool === 'cursor') {
          if (typeof window.__findPaperActionTarget === 'function') {
            const hitAct = window.__findPaperActionTarget(this, this.mouseX, this.mouseY);
            if (hitAct) {
              this.canvas.style.cursor = hitAct.disabled ? 'not-allowed' : 'pointer';
              return;
            }
          }
          if (typeof window.__findPaperDragTarget === 'function' && window.__findPaperDragTarget(this, this.mouseX, this.mouseY)) {
            this.canvas.style.cursor = 'ns-resize';
            return;
          }
          if (this.draggingDrawingHandle) {
            this.canvas.style.cursor = this.draggingDrawingHandle.generic
              ? 'grabbing'
              : (this.draggingDrawingHandle.handle === 'width' ? 'ew-resize' : 'ns-resize');
            return;
          }
          if (this.draggingDrawingBody) {
            this.canvas.style.cursor = 'grabbing';
            return;
          }
          const dhHit = Array.isArray(this._drawHandleBoxes) ? this._drawHandleBoxes.find(h => Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= 10) : null;
          if (dhHit) {
            this.canvas.style.cursor = dhHit.kind === 'hline' ? 'ns-resize' : 'grab';
            return;
          }
          if (this.movableDrawing && typeof this.findDrawingAtPoint === 'function' && this.findDrawingAtPoint(this.mouseX, this.mouseY) === this.movableDrawing) {
            this.canvas.style.cursor = 'move';
            return;
          }
          const hHit = Array.isArray(this._posHandleBoxes) ? this._posHandleBoxes.find(h => Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= 9) : null;
          if (hHit) {
            this.canvas.style.cursor = hHit.handle === 'width' ? 'ew-resize' : 'ns-resize';
            return;
          }
          const bHit = Array.isArray(this._posBodyBoxes) ? this._posBodyBoxes.find(b => this.mouseX >= b.x1 && this.mouseX <= b.x2 && this.mouseY >= b.y1 && this.mouseY <= b.y2) : null;
          if (bHit) {
            this.canvas.style.cursor = 'grab';
            return;
          }
          if (!this.tempDrawing && !app.hideDrawings && this.getAxisZone(this.mouseX, this.mouseY) === 'chart' && typeof this.findDrawingAtPoint === 'function') {
            const hoverD = this.hoveredDrawing || this.findDrawingAtPoint(this.mouseX, this.mouseY);
            this.hoveredDrawing = hoverD || null;
            if (hoverD) {
              this.canvas.style.cursor = 'default';
              return;
            }
          } else {
            this.hoveredDrawing = null;
          }
        } else {
          this.hoveredDrawing = null;
        }
        const zone = this.getAxisZone(this.mouseX, this.mouseY);
        if (zone === 'price') this.canvas.style.cursor = 'ns-resize';
        else if (zone === 'time') this.canvas.style.cursor = 'ew-resize';
        else if (app.activeTool === 'cursor_arrow') this.canvas.style.cursor = 'default';
        else this.canvas.style.cursor = 'crosshair';
      }

      handleAxisDrag(e) {
        if (this.isDraggingPriceAxis) {
          const dy = e.clientY - this.axisDragStartY;
          const midT = (this.axisDragStartMinT + this.axisDragStartMaxT) * 0.5;
          const halfSpan = Math.max(1e-9, (this.axisDragStartMaxT - this.axisDragStartMinT) * 0.5);
          const scaleFactor = Math.exp(dy * 0.007);
          const newHalf = Math.max(1e-9, halfSpan * scaleFactor);
          this.manualMinT = midT - newHalf;
          this.manualMaxT = midT + newHalf;
          this.render();
          return true;
        }
        if (this.isDraggingTimeAxis) {
          const dx = e.clientX - this.axisDragStartX;
          const zoomFactor = Math.exp(dx * 0.0055);
          const newWidth = Math.max(1.0, Math.min(60, this.axisDragStartWidth * zoomFactor));
          this.candleWidth = newWidth;
          this.candleGap = newWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
          this.render();
          return true;
        }
        return false;
      }

      onDoubleClick(e) {
        if (this.tempDrawing && (this.tempDrawing.type === 'path' || this.tempDrawing.type === 'polyline') && Array.isArray(this.tempDrawing.pts) && this.tempDrawing.pts.length >= 2) {
          this.drawings.push({ type: this.tempDrawing.type, pts: [...this.tempDrawing.pts] });
          this.tempDrawing = null;
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
          if (!app.stayInDrawingMode) setActiveTool(app.activeCursorTool || 'cursor');
          this.render();
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const zone = this.getAxisZone(mx, my);
        if (zone === 'price') {
          this.autoPriceScale = true;
          this.manualMinT = null;
          this.manualMaxT = null;
          this.render();
        } else if (zone === 'time') {
          this.candleWidth = 8;
          this.candleGap = 2.5;
          this.scrollOffset = 0;
          this.scrollAccum = 0;
          this.render();
        } else if (zone === 'chart' && typeof this.findDrawingAtPoint === 'function') {
          const hitD = this.findDrawingAtPoint(mx, my);
          if (hitD) {
            this.selectedDrawing = hitD;
            this.render();
            if (typeof openDrawingEditModal === 'function') openDrawingEditModal(this, hitD);
          }
        }
      }

      onMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;

        if (this.draggingSubPane) {
          const st = this.draggingSubPane;
          const dy = this.mouseY - st.startY;
          const minPaneH = 48;
          const minChartH = 110;
          if (st.prevKey) {
            const sumH = st.origH + st.origPrevH;
            const newPrevH = Math.max(minPaneH, Math.min(sumH - minPaneH, st.origPrevH + dy));
            const newH = sumH - newPrevH;
            this.subPaneHeights[st.prevKey] = Math.round(newPrevH);
            this.subPaneHeights[st.key] = Math.round(newH);
          } else {
            const maxPaneH = Math.max(minPaneH, st.totalAvailH - minChartH - st.otherSubH);
            const newH = Math.max(minPaneH, Math.min(maxPaneH, st.origH - dy));
            this.subPaneHeights[st.key] = Math.round(newH);
          }
          this.render();
          return;
        }
        if (this.draggingPaperLine && typeof window.__updatePaperDrag === 'function') {
          const newPrice = this.yToPrice(this.mouseY);
          if (Number.isFinite(newPrice) && newPrice > 0) {
            window.__updatePaperDrag(this, this.draggingPaperLine, newPrice);
            this.render();
          }
          return;
        }
        if (this.draggingDrawingHandle) {
          const st = this.draggingDrawingHandle;
          const d = st.drawing;
          const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
          const snapPt = this.getSnapPoint(this.mouseX, this.mouseY, activeCandles);
          const rawP = app.magnetMode ? snapPt.price : this.yToPrice(this.mouseY);
          if (st.generic) {
            const hObj = st.handleObj;
            if (hObj && hObj.kind === 'hline') {
              if (Number.isFinite(rawP) && rawP > 0) d.price = rawP;
            } else if (hObj && hObj.ptRef) {
              const rawCi = (app.magnetMode && snapPt.snapped) ? Math.round(snapPt.ci) : this.xToCandleIndex(this.mouseX);
              this.updateMovedPoint(hObj.ptRef, rawCi, (Number.isFinite(rawP) && rawP > 0) ? rawP : hObj.ptRef.price, activeCandles);
            }
            this.render();
            this.updateAxisCursor();
            return;
          }
          const norm = this.normalizePositionDrawing(d);
          const isLong = norm.isLong;
          const minGap = Math.max(1e-7, Math.abs(norm.entry) * 0.0005);
          if (st.handle === 'target' && Number.isFinite(rawP) && rawP > 0) {
            d.tpPrice = isLong ? Math.max(norm.entry + minGap, rawP) : Math.min(norm.entry - minGap, rawP);
            d.end.price = d.tpPrice;
          } else if (st.handle === 'stop' && Number.isFinite(rawP) && rawP > 0) {
            d.slPrice = isLong ? Math.min(Math.max(1e-8, norm.entry - minGap), rawP) : Math.max(norm.entry + minGap, rawP);
          } else if (st.handle === 'entry' && Number.isFinite(rawP) && rawP > 0) {
            const lo = Math.min(norm.slPrice, norm.tpPrice) + minGap;
            const hi = Math.max(norm.slPrice, norm.tpPrice) - minGap;
            if (hi > lo) d.start.price = Math.max(lo, Math.min(hi, rawP));
          } else if (st.handle === 'width') {
            const rawCi = this.xToCandleIndex(this.mouseX);
            d.end.ci = Math.max((d.start.ci || 0) + 4, rawCi);
            d.end.ts = this.ciToTimestamp(d.end.ci, activeCandles);
          }
          this.render();
          this.updateAxisCursor();
          return;
        }
        if (this.draggingDrawingBody) {
          const st = this.draggingDrawingBody;
          const d = st.drawing;
          const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
          if (st.generic) {
            const curCi = this.xToCandleIndex(this.mouseX);
            const dCi = curCi - st.startCi;
            const dy = this.mouseY - st.startY;
            if (d.type === 'hline') {
              const nextP = this.yToPrice(st.origY + dy);
              if (Number.isFinite(nextP) && nextP > 0) d.price = nextP;
            } else if (Array.isArray(st.points)) {
              for (let i = 0; i < st.points.length; i++) {
                const item = st.points[i];
                const nextP = this.yToPrice(item.origY + dy);
                this.updateMovedPoint(item.pt, item.origCi + dCi, (Number.isFinite(nextP) && nextP > 0) ? nextP : item.pt.price, activeCandles);
              }
            }
            this.render();
            this.updateAxisCursor();
            return;
          }
          const curCi = this.xToCandleIndex(this.mouseX);
          const curPrice = this.yToPrice(this.mouseY);
          const dCi = curCi - st.startCi;
          const dP = (Number.isFinite(curPrice) && Number.isFinite(st.startPrice)) ? (curPrice - st.startPrice) : 0;
          d.start.ci = st.origStartCi + dCi;
          d.end.ci = st.origEndCi + dCi;
          if (st.origEntry + dP > 0 && st.origTp + dP > 0 && st.origSl + dP > 0) {
            d.start.price = st.origEntry + dP;
            d.tpPrice = st.origTp + dP;
            d.slPrice = st.origSl + dP;
            d.end.price = d.tpPrice;
          }
          if (activeCandles && activeCandles.length) {
            d.start.ts = this.ciToTimestamp(d.start.ci, activeCandles);
            d.end.ts = this.ciToTimestamp(d.end.ci, activeCandles);
          }
          this.render();
          this.updateAxisCursor();
          return;
        }
        if (this.isDraggingPriceAxis || this.isDraggingTimeAxis) {
          return;
        }

        if (this.floatingNav) {
          const chartW = this.width - this.priceScaleWidth;
          const centerX = chartW / 2;
          const isNear = (Math.abs(this.mouseX - centerX) <= 150 && this.mouseY >= (this.height - 95));
          this.floatingNav.classList.toggle('is-visible', isNear);
        }

        const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        if (this.isDragging) {
          const dx = e.clientX - this.dragStartX;
          const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
          const minScroll = this.getMinScroll(this.width - this.priceScaleWidth, step);
          const maxScroll = Math.max(0, activeCandles.length - 2);
          const candleDelta = Math.round(dx / Math.max(0.001, step));
          this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.dragStartOffset + candleDelta));
          if (!this.autoPriceScale) {
            const dy = e.clientY - this.dragStartY;
            const spanT = Math.max(1e-9, this.dragStartMaxT - this.dragStartMinT);
            const tPerPx = spanT / Math.max(1, this.chartH || (this.height - this.timeScaleHeight));
            this.manualMinT = this.dragStartMinT + dy * tPerPx;
            this.manualMaxT = this.dragStartMaxT + dy * tPerPx;
          }
        }

        if (this.tempDrawing) {
          const snapPt = this.getSnapPoint(this.mouseX, this.mouseY, activeCandles);
          this.tempDrawing.current = snapPt;
          if ((this.tempDrawing.type === 'brush' || this.tempDrawing.type === 'highlighter') && this.tempDrawing.isPainting) {
            const pts = this.tempDrawing.pts;
            const prev = pts[pts.length - 1];
            const dist = prev ? Math.hypot((snapPt.mouseX || 0) - (prev.mouseX || 0), (snapPt.mouseY || 0) - (prev.mouseY || 0)) : 99;
            if (dist >= 4) pts.push(snapPt);
          } else if (this.tempDrawing.type === 'zoom' && this.tempDrawing.isZoomDragging) {
            this.tempDrawing.currentX = this.mouseX;
          }
        }

        this.render();
        this.updateAxisCursor();

        if (app.syncCrosshair) {
          const chartW = this.width - this.priceScaleWidth;
          const chartH = this.chartH || (this.height - this.timeScaleHeight);
          const isValidHover = (this.hoverCandle && this.mouseX >= 0 && this.mouseX <= chartW && this.mouseY >= 0 && this.mouseY <= chartH);
          if (isValidHover) {
            const cursorPrice = this.yToPrice(Math.round(this.mouseY));
            broadcastCrosshair(this.index, this.hoverCandle[0], cursorPrice, this.symbol);
          } else {
            broadcastCrosshair(this.index, null, null, null);
          }
        }
      }

      onMouseDown(e) {
        if (e.button !== 0) return;
        if (typeof closeChartContextMenu === 'function') closeChartContextMenu();

        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const subBtnHit = this.findSubPaneButtonAt(mx, my);
        if (subBtnHit) {
          if (subBtnHit.action === 'up') this.moveSubPaneKey(subBtnHit.key, -1);
          else if (subBtnHit.action === 'down') this.moveSubPaneKey(subBtnHit.key, 1);
          else if (subBtnHit.action === 'close') this.closeSubPaneKey(subBtnHit.key);
          return;
        }
        const subBorderHit = this.findSubPaneBorderAt(mx, my);
        if (subBorderHit) {
          const totalAvailH = Math.max(120, this.height - this.timeScaleHeight);
          const otherSubH = this.subPanes
            .filter(p => p.key !== subBorderHit.pane.key)
            .reduce((s, p) => s + p.height, 0);
          this.subPanes.forEach(p => {
            if (!Number.isFinite(this.subPaneHeights[p.key])) {
              this.subPaneHeights[p.key] = p.height;
            }
          });
          this.draggingSubPane = {
            key: subBorderHit.pane.key,
            prevKey: subBorderHit.prevPane ? subBorderHit.prevPane.key : null,
            startY: my,
            origH: subBorderHit.pane.height,
            origPrevH: subBorderHit.prevPane ? subBorderHit.prevPane.height : 0,
            totalAvailH,
            otherSubH
          };
          this.canvas.style.cursor = 'ns-resize';
          document.body.style.cursor = 'ns-resize';
          return;
        }
        const axisZone = this.getAxisZone(mx, my);
        if (axisZone === 'price') {
          this.isDraggingPriceAxis = true;
          this.axisDragStartY = e.clientY;
          this.axisDragStartMinT = this.minT;
          this.axisDragStartMaxT = this.maxT;
          this.autoPriceScale = false;
          this.manualMinT = this.minT;
          this.manualMaxT = this.maxT;
          this.canvas.style.cursor = 'ns-resize';
          document.body.style.cursor = 'ns-resize';
          return;
        }
        if (axisZone === 'time') {
          this.isDraggingTimeAxis = true;
          this.axisDragStartX = e.clientX;
          this.axisDragStartWidth = this.candleWidth;
          this.canvas.style.cursor = 'ew-resize';
          document.body.style.cursor = 'ew-resize';
          return;
        }

        // Single-click Select & Drag Drawing (handle or body) when Cursor tool is active
        if ((typeof isCursorTool === 'function' ? isCursorTool(app.activeTool) : app.activeTool === 'cursor') && !app.hideDrawings && !app.lockDrawings) {
          const dhHit = Array.isArray(this._drawHandleBoxes) ? this._drawHandleBoxes.find(h => Math.hypot(mx - h.x, my - h.y) <= 10) : null;
          if (dhHit && dhHit.drawing && !dhHit.drawing.locked) {
            this.selectedDrawing = dhHit.drawing;
            this.movableDrawing = dhHit.drawing;
            this.draggingDrawingHandle = { drawing: dhHit.drawing, generic: true, handleObj: dhHit };
            this.canvas.style.cursor = 'grabbing';
            document.body.style.cursor = 'grabbing';
            this.render();
            return;
          }
          const hitGeneric = typeof this.findDrawingAtPoint === 'function' ? this.findDrawingAtPoint(mx, my) : null;
          if (hitGeneric && !hitGeneric.locked && hitGeneric.type !== 'long' && hitGeneric.type !== 'short') {
            const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
            this.selectedDrawing = hitGeneric;
            this.movableDrawing = hitGeneric;
            this.draggingDrawingBody = this.createGenericDragBodyState(hitGeneric, mx, my, activeCandles);
            this.canvas.style.cursor = 'grabbing';
            document.body.style.cursor = 'grabbing';
            this.render();
            return;
          }
          if (this.movableDrawing) {
            this.movableDrawing = null;
            if (this.selectedDrawing && this.selectedDrawing.type !== 'long' && this.selectedDrawing.type !== 'short') {
              this.selectedDrawing = null;
            }
            this.render();
          }
        }

        // Feature #1: Click action buttons (x, reverse, confirm, remove SL/TP) or drag SL/TP/Limit handles
        if (typeof isCursorTool === 'function' ? isCursorTool(app.activeTool) : app.activeTool === 'cursor') {
          if (typeof window.__handlePaperActionClick === 'function' && window.__handlePaperActionClick(this, mx, my)) {
            this.render();
            return;
          }
          if (typeof window.__findPaperDragTarget === 'function') {
            const hitPaper = window.__findPaperDragTarget(this, mx, my);
            if (hitPaper) {
              this.draggingPaperLine = hitPaper;
              this.canvas.style.cursor = 'ns-resize';
              document.body.style.cursor = 'ns-resize';
              return;
            }
          }
          const oHit = Array.isArray(this._posOrderBtns) ? this._posOrderBtns.find(b => mx >= b.x1 && mx <= b.x2 && my >= b.y1 && my <= b.y2) : null;
          if (oHit && oHit.drawing) {
            if (typeof window.__placeOrderFromPositionTool === 'function') {
              window.__placeOrderFromPositionTool(this, oHit.drawing);
            }
            return;
          }
          const hHit = Array.isArray(this._posHandleBoxes) ? this._posHandleBoxes.find(h => Math.hypot(mx - h.x, my - h.y) <= 9) : null;
          if (hHit && hHit.drawing && !hHit.drawing.locked) {
            const norm = this.normalizePositionDrawing(hHit.drawing);
            this.selectedDrawing = hHit.drawing;
            this.draggingDrawingHandle = {
              drawing: hHit.drawing,
              handle: hHit.handle,
              origCi: hHit.drawing.start.ci,
              origPrice: norm.entry,
              origEndCi: hHit.drawing.end.ci,
              origTp: norm.tpPrice,
              origSl: norm.slPrice
            };
            this.canvas.style.cursor = hHit.handle === 'width' ? 'ew-resize' : 'ns-resize';
            document.body.style.cursor = this.canvas.style.cursor;
            this.render();
            return;
          }
          const bHit = Array.isArray(this._posBodyBoxes) ? [...this._posBodyBoxes].reverse().find(b => mx >= b.x1 && mx <= b.x2 && my >= b.y1 && my <= b.y2) : null;
          if (bHit && bHit.drawing && !bHit.drawing.locked) {
            const norm = this.normalizePositionDrawing(bHit.drawing);
            this.selectedDrawing = bHit.drawing;
            this.draggingDrawingBody = {
              drawing: bHit.drawing,
              startCi: this.xToCandleIndex(mx),
              startPrice: this.yToPrice(my),
              origStartCi: bHit.drawing.start.ci || 0,
              origEndCi: bHit.drawing.end.ci || ((bHit.drawing.start.ci || 0) + 18),
              origEntry: norm.entry,
              origTp: norm.tpPrice,
              origSl: norm.slPrice
            };
            this.canvas.style.cursor = 'grabbing';
            document.body.style.cursor = 'grabbing';
            this.render();
            return;
          }
          if (this.selectedDrawing) {
            this.selectedDrawing = null;
          }
        }

        // Replay Cut-Point Selection
        if (app.replay && app.replay.isSelectingCut) {
          const ci = this.xToCandleIndex(this.mouseX);
          const roundIdx = Math.max(0, Math.min(this.candles.length - 1, Math.round(ci)));
          if (this.candles[roundIdx]) {
            setReplayTimestamp(this.candles[roundIdx][0]);
          }
          return;
        }

        const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const pt = this.getSnapPoint(this.mouseX, this.mouseY, activeCandles);

        if (app.activeTool === 'zoom') {
          this.tempDrawing = {
            type: 'zoom',
            isZoomDragging: true,
            start: pt,
            current: pt,
            startX: this.mouseX,
            currentX: this.mouseX
          };
          this.render();
          return;
        }

        if ((typeof isCursorTool === 'function' ? !isCursorTool(app.activeTool) : app.activeTool !== 'cursor') && app.hideDrawings && typeof setHideDrawingsMode === 'function') {
          setHideDrawingsMode(false);
        }

        const returnToCursor = () => {
          if (!app.stayInDrawingMode) setActiveTool(app.activeCursorTool || 'cursor');
        };
        const toolMeta = (typeof window.TV_TOOL_MAP !== 'undefined' && window.TV_TOOL_MAP[app.activeTool]) || null;
        const mode = toolMeta ? toolMeta.clickMode : null;

        if (mode === 'single' || app.activeTool === 'sticker') {
          const item = { type: app.activeTool, point: pt, price: pt.price };
          if (app.activeTool === 'sticker') item.emoji = app.activeSticker || '🎯';
          if (app.activeTool === 'pricelabel') item.text = formatPrice(pt.price, this.symbol);
          this.drawings.push(item);
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
          returnToCursor();
          this.render();
          return;
        }

        if (mode === 'text') {
          if (typeof openTextNoteModal === 'function') {
            openTextNoteModal(this, pt, app.activeTool);
          }
          returnToCursor();
          return;
        }

        if (mode === 'brush') {
          this.tempDrawing = {
            type: app.activeTool,
            isPainting: true,
            pts: [pt],
            current: pt
          };
          this.render();
          return;
        }

        if (mode === 'multi3' || mode === 'multi4' || mode === 'multi5' || mode === 'multi6' || mode === 'poly') {
          const reqPts = mode === 'multi3' ? 3 : (mode === 'multi4' ? 4 : (mode === 'multi5' ? 5 : (mode === 'multi6' ? 6 : 99)));
          if (!this.tempDrawing || this.tempDrawing.type !== app.activeTool) {
            this.tempDrawing = { type: app.activeTool, pts: [pt], current: pt, need: reqPts };
          } else {
            this.tempDrawing.pts.push(pt);
            if (reqPts < 99 && this.tempDrawing.pts.length >= reqPts) {
              this.drawings.push({ type: app.activeTool, pts: [...this.tempDrawing.pts] });
              this.tempDrawing = null;
              if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
              returnToCursor();
            }
          }
          this.render();
          return;
        }

        if (mode === 'two' || app.activeTool === 'measure') {
          if (!this.tempDrawing) {
            this.tempDrawing = {
              type: app.activeTool,
              start: pt,
              current: pt
            };
          } else {
            const created = {
              type: this.tempDrawing.type,
              start: { ...this.tempDrawing.start },
              end: { ...pt }
            };
            if (created.type === 'long' || created.type === 'short') {
              if (Math.abs((created.end.ci ?? created.start.ci) - created.start.ci) < 4) {
                const nextEndCi = (created.start.ci || 0) + 18;
                created.end = { ...created.end, ci: nextEndCi, ts: this.ciToTimestamp(nextEndCi, activeCandles) };
              }
              this.normalizePositionDrawing(created);
              this.selectedDrawing = created;
            }
            this.drawings.push(created);
            this.tempDrawing = null;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
            returnToCursor();
          }
          this.render();
          return;
        }

        if (e.shiftKey) {
          this.tempDrawing = { type: 'measure', start: pt, current: pt };
          setActiveTool('measure');
          this.render();
          return;
        }

        this.isDragging = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.dragStartOffset = this.scrollOffset;
        this.dragStartMinT = this.minT;
        this.dragStartMaxT = this.maxT;
        this.canvas.style.cursor = 'grabbing';
      }

      onMouseLeave() {
        this.mouseX = -1;
        this.mouseY = -1;
        this.hoverCandle = null;
        this.hoverCandleIndex = -1;
        this.isDragging = false;
        this.updateAxisCursor();
        if (this.floatingNav) this.floatingNav.classList.remove('is-visible');
        if (app.syncCrosshair) broadcastCrosshair(this.index, null, null, null);
        this.render();
      }

      onWheel(e) {
        e.preventDefault();
        const chartW = this.width - this.priceScaleWidth;
        const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const total = activeCandles.length;
        if (total === 0) return;

        let dx = e.deltaX;
        let dy = e.deltaY;

        // Line / page deltaMode normalizer
        if (e.deltaMode === 1) { // DOM_DELTA_LINE
          dx *= 20;
          dy *= 20;
        } else if (e.deltaMode === 2) { // DOM_DELTA_PAGE
          dx *= chartW;
          dy *= this.height;
        }

        // Shift key converts vertical wheel into horizontal scroll
        if (e.shiftKey && Math.abs(dy) > Math.abs(dx)) {
          dx = dy;
          dy = 0;
        }

        // Trackpad pinch-to-zoom in Chromium has ctrlKey = true
        if (e.ctrlKey) {
          if (dy === 0 && dx !== 0) { dy = dx; dx = 0; }
        }

        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const subBtnHit = this.findSubPaneButtonAt(mx, my);
        if (subBtnHit) {
          if (subBtnHit.action === 'up') this.moveSubPaneKey(subBtnHit.key, -1);
          else if (subBtnHit.action === 'down') this.moveSubPaneKey(subBtnHit.key, 1);
          else if (subBtnHit.action === 'close') this.closeSubPaneKey(subBtnHit.key);
          return;
        }
        const subBorderHit = this.findSubPaneBorderAt(mx, my);
        if (subBorderHit) {
          const totalAvailH = Math.max(120, this.height - this.timeScaleHeight);
          const otherSubH = this.subPanes
            .filter(p => p.key !== subBorderHit.pane.key)
            .reduce((s, p) => s + p.height, 0);
          this.subPanes.forEach(p => {
            if (!Number.isFinite(this.subPaneHeights[p.key])) {
              this.subPaneHeights[p.key] = p.height;
            }
          });
          this.draggingSubPane = {
            key: subBorderHit.pane.key,
            prevKey: subBorderHit.prevPane ? subBorderHit.prevPane.key : null,
            startY: my,
            origH: subBorderHit.pane.height,
            origPrevH: subBorderHit.prevPane ? subBorderHit.prevPane.height : 0,
            totalAvailH,
            otherSubH
          };
          this.canvas.style.cursor = 'ns-resize';
          document.body.style.cursor = 'ns-resize';
          return;
        }
        const axisZone = this.getAxisZone(mx, my);

        // 0A. PRICE AXIS TWO-FINGER SWIPE / WHEEL (Stretch / Compress vertically)
        if (axisZone === 'price' && Math.abs(dy) > 0.3) {
          this.autoPriceScale = false;
          const curMin = Number.isFinite(this.minT) ? this.minT : 0;
          const curMax = Number.isFinite(this.maxT) ? this.maxT : 100;
          const midT = (curMin + curMax) * 0.5;
          const halfSpan = Math.max(1e-9, (curMax - curMin) * 0.5);
          const scaleFactor = Math.max(0.65, Math.min(1.5, Math.exp(dy * 0.004)));
          const newHalf = Math.max(1e-9, halfSpan * scaleFactor);
          this.manualMinT = midT - newHalf;
          this.manualMaxT = midT + newHalf;
          this.render();
          return;
        }

        // 0B. TIME AXIS TWO-FINGER SWIPE / WHEEL (Horizontal zoom anchored right)
        if (axisZone === 'time' && Math.abs(dy) >= Math.abs(dx) && Math.abs(dy) > 0.3) {
          const zoomFactor = Math.max(0.7, Math.min(1.4, Math.exp(-dy * 0.0055)));
          const newWidth = Math.max(1.0, Math.min(60, this.candleWidth * zoomFactor));
          if (Math.abs(newWidth - this.candleWidth) > 0.001) {
            this.candleWidth = newWidth;
            this.candleGap = newWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
            this.render();
          }
          return;
        }

        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        const maxScroll = Math.max(0, total - 2);

        // 1. HORIZONTAL SCROLL (Two fingers swiping left/right on touchpad, horizontal tilt wheel, Shift+wheel)
        if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.3) {
          if (typeof this.scrollAccum !== 'number') this.scrollAccum = 0;

          // Natural scroll:
          // Swipe right (dx < 0) -> chart moves right, viewing older candles (scrollOffset increases)
          // Swipe left (dx > 0) -> chart moves left, viewing newer candles (scrollOffset decreases)
          this.scrollAccum -= dx;

          const minScroll = this.getMinScroll(chartW, step);
          const candleDelta = Math.trunc(this.scrollAccum / Math.max(0.001, step));
          if (candleDelta !== 0) {
            this.scrollAccum -= candleDelta * step;
            const newOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset + candleDelta));
            if (newOffset !== this.scrollOffset) {
              this.scrollOffset = newOffset;
              this.render();
            }
          }

          if (this.scrollOffset === minScroll && this.scrollAccum < 0) this.scrollAccum = 0;
          if (this.scrollOffset === maxScroll && this.scrollAccum > 0) this.scrollAccum = 0;
          return;
        }

        // 2. ZOOM (Mouse wheel, touchpad pinch, or vertical scroll)
        if (Math.abs(dy) > 0.3) {
          let zoomFactor;
          if (Math.abs(dy) > 40) {
            // Stepped mouse wheel
            zoomFactor = dy < 0 ? 1.15 : 0.85;
          } else {
            // Smooth touchpad pinch
            zoomFactor = Math.exp(-dy * 0.006);
            zoomFactor = Math.max(0.7, Math.min(1.4, zoomFactor));
          }

          const oldStep = step;
          const newWidth = Math.max(1.0, Math.min(60, this.candleWidth * zoomFactor));

          if (Math.abs(newWidth - this.candleWidth) > 0.001) {
            const mouseX = Math.max(0, Math.min(this.mouseX >= 0 ? this.mouseX : chartW / 2, chartW));
            const newGap = newWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
            const newStep = newWidth + newGap;

            const minScrollZoom = this.getMinScroll(chartW, newStep);
            const candleOffset = (chartW - mouseX) / Math.max(0.001, oldStep);
            const newCandleOffset = (chartW - mouseX) / Math.max(0.001, newStep);

            this.candleWidth = newWidth;
            this.candleGap = newGap;

            this.scrollOffset = Math.max(minScrollZoom, Math.min(maxScroll, this.scrollOffset + Math.round(candleOffset - newCandleOffset)));

            this.render();
          }
        }
      }

      onTouchStart(e) {
        if (!this.candles || this.candles.length === 0) return;
        const rect = this.canvas.getBoundingClientRect();
        if (e.touches.length === 1) {
          const mx = e.touches[0].clientX - rect.left;
          const my = e.touches[0].clientY - rect.top;
          const zone = this.getAxisZone(mx, my);
          this.touchZone = zone;
          if (zone === 'price') {
            this.isDraggingPriceAxis = true;
            this.axisDragStartY = e.touches[0].clientY;
            this.axisDragStartMinT = this.minT;
            this.axisDragStartMaxT = this.maxT;
            this.autoPriceScale = false;
            this.manualMinT = this.minT;
            this.manualMaxT = this.maxT;
            return;
          }
          if (zone === 'time') {
            this.isDraggingTimeAxis = true;
            this.axisDragStartX = e.touches[0].clientX;
            this.axisDragStartWidth = this.candleWidth;
            return;
          }
          if (this.movableDrawing && !app.lockDrawings) {
            const dhHit = Array.isArray(this._drawHandleBoxes) ? this._drawHandleBoxes.find(h => Math.hypot(mx - h.x, my - h.y) <= 14) : null;
            if (dhHit && dhHit.drawing) {
              this.draggingDrawingHandle = { drawing: dhHit.drawing, generic: true, handleObj: dhHit };
              return;
            }
            if (typeof this.findDrawingAtPoint === 'function' && this.findDrawingAtPoint(mx, my) === this.movableDrawing) {
              const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
              this.draggingDrawingBody = this.createGenericDragBodyState(this.movableDrawing, mx, my, activeCandles);
              return;
            }
          }
          this.isTouchPanning = true;
          this.touchStartX = e.touches[0].clientX;
          this.touchStartY = e.touches[0].clientY;
          this.touchStartTime = Date.now();
          this.touchMovedDist = 0;
          this.touchStartOffset = this.scrollOffset;
        } else if (e.touches.length >= 2) {
          this.isTouchPanning = false;
          this.isDraggingPriceAxis = false;
          this.isDraggingTimeAxis = false;
          this.isTouchTwoFinger = true;
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          this.touchTwoZone = this.getAxisZone(midX - rect.left, midY - rect.top);
          this.touchTwoStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          this.touchTwoStartMidX = midX;
          this.touchTwoStartMidY = midY;
          this.touchTwoStartWidth = this.candleWidth;
          this.touchTwoStartOffset = this.scrollOffset;
          this.axisDragStartMinT = this.minT;
          this.axisDragStartMaxT = this.maxT;
        }
      }

      onTouchMove(e) {
        const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        if (!activeCandles || activeCandles.length === 0) return;
        if (e.cancelable) e.preventDefault();
        const total = activeCandles.length;
        const maxScroll = Math.max(0, total - 2);
        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);

        if (e.touches.length === 1) {
          if (this.draggingDrawingHandle || this.draggingDrawingBody) {
            this.mouseX = e.touches[0].clientX - this.canvas.getBoundingClientRect().left;
            this.mouseY = e.touches[0].clientY - this.canvas.getBoundingClientRect().top;
            this.onMouseMove({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
            return;
          }
          if (this.isDraggingPriceAxis || this.isDraggingTimeAxis) {
            this.handleAxisDrag({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
            return;
          }
          if (this.isTouchPanning) {
            const dx = e.touches[0].clientX - this.touchStartX;
            const dy = e.touches[0].clientY - (this.touchStartY ?? e.touches[0].clientY);
            this.touchMovedDist = Math.max(this.touchMovedDist || 0, Math.hypot(dx, dy));
            const minScroll = this.getMinScroll(this.width - this.priceScaleWidth, step);
            const candleDelta = Math.round(dx / Math.max(0.001, step));
            this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.touchStartOffset + candleDelta));
            this.render();
          }
        } else if (e.touches.length >= 2 && this.isTouchTwoFinger) {
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          if (this.touchTwoZone === 'price') {
            this.autoPriceScale = false;
            const dy = midY - this.touchTwoStartMidY;
            const midT = (this.axisDragStartMinT + this.axisDragStartMaxT) * 0.5;
            const halfSpan = Math.max(1e-9, (this.axisDragStartMaxT - this.axisDragStartMinT) * 0.5);
            const newHalf = Math.max(1e-9, halfSpan * Math.exp(dy * 0.007));
            this.manualMinT = midT - newHalf;
            this.manualMaxT = midT + newHalf;
            this.render();
            return;
          }

          const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

          // Horizontal two-finger pan
          const dx = midX - this.touchTwoStartMidX;
          const candleDelta = Math.round(dx / Math.max(0.001, step));

          // Pinch zoom
          if (this.touchTwoStartDist > 10) {
            const scale = dist / this.touchTwoStartDist;
            const newWidth = Math.max(1.0, Math.min(60, this.touchTwoStartWidth * scale));
            this.candleWidth = newWidth;
            this.candleGap = newWidth >= 3 ? Math.max(1, newWidth * 0.25) : 0;
          }

          const minScrollTwo = this.getMinScroll(this.width - this.priceScaleWidth, this.candleWidth + this.candleGap);
          this.scrollOffset = Math.max(minScrollTwo, Math.min(maxScroll, this.touchTwoStartOffset + candleDelta));
          this.render();
        }
      }

      onTouchEnd(e) {
        if (e.touches.length === 0) {
          if (this.draggingDrawingHandle || this.draggingDrawingBody) {
            this.draggingDrawingHandle = null;
            this.draggingDrawingBody = null;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(this);
            this.render();
            return;
          }
          const wasCleanTap = this.touchZone === 'chart' && (this.touchMovedDist || 0) < 14 && (Date.now() - (this.touchStartTime || 0)) < 320;
          this.isTouchPanning = false;
          this.isTouchTwoFinger = false;
          this.isDraggingPriceAxis = false;
          this.isDraggingTimeAxis = false;
          if (wasCleanTap && e.changedTouches && e.changedTouches.length === 1) {
            const rect = this.canvas.getBoundingClientRect();
            const mx = e.changedTouches[0].clientX - rect.left;
            const my = e.changedTouches[0].clientY - rect.top;
            const now = Date.now();
            if (this._lastTapTime && (now - this._lastTapTime) <= 360 && Math.hypot(mx - this._lastTapX, my - this._lastTapY) <= 34) {
              this._lastTapTime = 0;
              const hitD = typeof this.findDrawingAtPoint === 'function' ? this.findDrawingAtPoint(mx, my) : null;
              if (hitD) {
                if (e.cancelable) e.preventDefault();
                this.selectedDrawing = hitD;
                this.render();
                if (typeof openDrawingEditModal === 'function') openDrawingEditModal(this, hitD);
              }
            } else {
              this._lastTapTime = now;
              this._lastTapX = mx;
              this._lastTapY = my;
              if (!app.lockDrawings && typeof this.findDrawingAtPoint === 'function') {
                const tapHit = this.findDrawingAtPoint(mx, my);
                if (tapHit && tapHit.type !== 'long' && tapHit.type !== 'short') {
                  this.selectedDrawing = tapHit;
                  this.movableDrawing = tapHit;
                  this.render();
                } else if (this.movableDrawing && (!tapHit || tapHit !== this.movableDrawing)) {
                  this.movableDrawing = null;
                  this.render();
                }
              }
            }
          }
        } else if (e.touches.length === 1) {
          this.isTouchTwoFinger = false;
          this.isDraggingPriceAxis = false;
          this.isDraggingTimeAxis = false;
          if (this.movableDrawing && !app.lockDrawings) {
            const dhHit = Array.isArray(this._drawHandleBoxes) ? this._drawHandleBoxes.find(h => Math.hypot(mx - h.x, my - h.y) <= 14) : null;
            if (dhHit && dhHit.drawing) {
              this.draggingDrawingHandle = { drawing: dhHit.drawing, generic: true, handleObj: dhHit };
              return;
            }
            if (typeof this.findDrawingAtPoint === 'function' && this.findDrawingAtPoint(mx, my) === this.movableDrawing) {
              const activeCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
              this.draggingDrawingBody = this.createGenericDragBodyState(this.movableDrawing, mx, my, activeCandles);
              return;
            }
          }
          this.isTouchPanning = true;
          this.touchStartX = e.touches[0].clientX;
          this.touchStartY = e.touches[0].clientY;
          this.touchStartTime = Date.now();
          this.touchMovedDist = 0;
          this.touchStartOffset = this.scrollOffset;
        }
      }

      transformPrice(p) {
        if (this.scaleMode === 'log') return Math.log10(Math.max(1e-9, p));
        if (this.scaleMode === 'percent') {
          const base = Math.max(1e-9, Math.abs(this.scaleBasePrice || 1));
          return ((p - (this.scaleBasePrice || base)) / base) * 100;
        }
        return p;
      }

      inverseTransformPrice(t) {
        if (this.scaleMode === 'log') return Math.pow(10, t);
        if (this.scaleMode === 'percent') {
          const base = Math.max(1e-9, Math.abs(this.scaleBasePrice || 1));
          return (this.scaleBasePrice || base) + (t / 100) * base;
        }
        return t;
      }

      priceToY(p) {
        const t = this.transformPrice(p);
        const span = (this.maxT - this.minT) || 1;
        return this.chartH - ((t - this.minT) / span) * this.chartH;
      }

      yToPrice(y) {
        const span = (this.maxT - this.minT) || 1;
        const t = this.maxT - (y / (this.chartH || 1)) * span;
        return this.inverseTransformPrice(t);
      }

      formatScaleValue(price) {
        if (price === undefined || price === null || isNaN(price)) return '--';
        if (this.scaleMode === 'percent') {
          const pct = this.transformPrice(price);
          return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
        }
        return formatPrice(price, this.symbol);
      }

      render() {
        if (this.legendEl) {
          this.legendEl.style.display = (this.indicators.ohlc !== false) ? 'flex' : 'none';
        }
        if (this.legend && this.legend.vWrap) {
          this.legend.vWrap.style.display = this.indicators.volume ? 'inline' : 'none';
        }
        const w = this.width;
        const h = this.height;
        if (w === 0 || h === 0) return;

        const mainCtx = this.ctx;
        let ctx = mainCtx;
        if (!this.overlayCanvas || !this.overlayCtx) {
          // Single-canvas fallback: clear main canvas before drawing
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
        }

        const canvasChartW = w - this.priceScaleWidth;
        let chartW = canvasChartW;
        const totalAvailH = Math.max(120, h - this.timeScaleHeight);
        let chartH = totalAvailH;
        this.chartH = chartH;
        this.subPanes = [];

        const rawCandles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const transformSpecialChartData = (src, type) => {
          if (!src || src.length === 0) return src;
          if (type === 'heikin') return calcHeikinAshi(src);
          if (type !== 'renko' && type !== 'range' && type !== 'linebreak' && type !== 'kagi' && type !== 'pnf') return src;

          let hiAll = -Infinity, loAll = Infinity, sumTr = 0;
          for (let i = 0; i < src.length; i++) {
            const c = src[i];
            if (c[2] > hiAll) hiAll = c[2];
            if (c[3] < loAll) loAll = c[3];
            sumTr += Math.max(1e-9, c[2] - c[3]);
          }
          const avgTr = sumTr / Math.max(1, src.length);
          const span = Math.max(1e-8, hiAll - loAll);

          if (type === 'renko' || type === 'pnf') {
            const buildBricks = (boxSz) => {
              const bricks = [];
              let ref = src[0][4];
              for (let i = 1; i < src.length; i++) {
                const c = src[i];
                let g = 0;
                while (c[4] - ref >= boxSz && g < 20) {
                  bricks.push([c[0], ref, ref + boxSz, ref, ref + boxSz, c[5] || 0]);
                  ref += boxSz; g++;
                }
                g = 0;
                while (ref - c[4] >= boxSz && g < 20) {
                  bricks.push([c[0], ref, ref, ref - boxSz, ref - boxSz, c[5] || 0]);
                  ref -= boxSz; g++;
                }
              }
              return bricks;
            };
            let box = Math.max(1e-8, Math.min(avgTr * 1.1, span / 48));
            let out = buildBricks(box);
            if (out.length < 30) { box = Math.max(1e-8, span / 75); out = buildBricks(box); }
            if (type === 'pnf' && out.length >= 2) {
              const cols = [];
              let curDir = out[0][4] >= out[0][1] ? 1 : -1;
              let cTs = out[0][0], cOpen = out[0][1], cHigh = out[0][2], cLow = out[0][3], cClose = out[0][4], cVol = out[0][5];
              for (let k = 1; k < out.length; k++) {
                const b = out[k];
                const d = b[4] >= b[1] ? 1 : -1;
                if (d === curDir) {
                  cHigh = Math.max(cHigh, b[2]); cLow = Math.min(cLow, b[3]); cClose = b[4]; cTs = b[0]; cVol += b[5];
                } else {
                  cols.push([cTs, cOpen, cHigh, cLow, cClose, cVol]);
                  curDir = d; cTs = b[0]; cOpen = b[1]; cHigh = b[2]; cLow = b[3]; cClose = b[4]; cVol = b[5];
                }
              }
              cols.push([cTs, cOpen, cHigh, cLow, cClose, cVol]);
              return cols.length >= 3 ? cols : out;
            }
            return out.length >= 2 ? out : src;
          }

          if (type === 'range') {
            const customBox = Number(this.indConfig && this.indConfig.rangeBoxSize);
            const rBox = (Number.isFinite(customBox) && customBox > 0) ? customBox : Math.max(1e-8, avgTr * 1.15);
            const out = [];
            let cur = [src[0][0], src[0][1], src[0][2], src[0][3], src[0][4], src[0][5] || 0];
            for (let i = 1; i < src.length; i++) {
              const c = src[i];
              cur[2] = Math.max(cur[2], c[2]); cur[3] = Math.min(cur[3], c[3]); cur[4] = c[4]; cur[5] += (c[5] || 0);
              if (cur[2] - cur[3] >= rBox) {
                out.push(cur);
                cur = [c[0], c[4], c[2], c[3], c[4], 0];
              }
            }
            out.push(cur);
            return out.length >= 2 ? out : src;
          }

          if (type === 'linebreak') {
            let dir = src[0][4] >= src[0][1] ? 1 : -1;
            const lines = [[src[0][0], src[0][1], src[0][2], src[0][3], src[0][4], src[0][5] || 0]];
            for (let i = 1; i < src.length; i++) {
              const c = src[i];
              const last = lines[lines.length - 1];
              const recent = lines.slice(-3);
              const hi3 = Math.max(...recent.map(x => Math.max(x[1], x[4])));
              const lo3 = Math.min(...recent.map(x => Math.min(x[1], x[4])));
              if (dir === 1) {
                if (c[4] > last[4]) lines.push([c[0], last[4], c[4], last[4], c[4], c[5] || 0]);
                else if (c[4] < lo3) { lines.push([c[0], last[4], last[4], c[4], c[4], c[5] || 0]); dir = -1; }
              } else {
                if (c[4] < last[4]) lines.push([c[0], last[4], last[4], c[4], c[4], c[5] || 0]);
                else if (c[4] > hi3) { lines.push([c[0], last[4], c[4], last[4], c[4], c[5] || 0]); dir = 1; }
              }
            }
            return lines.length >= 2 ? lines : src;
          }

          if (type === 'kagi') {
            const buildKagi = (revSz) => {
              const res = [];
              let dir = src[0][4] >= src[0][1] ? 1 : -1;
              let curExtreme = src[0][4], openP = src[0][1];
              for (let i = 1; i < src.length; i++) {
                const c = src[i];
                if (dir === 1) {
                  if (c[4] >= curExtreme) curExtreme = c[4];
                  else if (curExtreme - c[4] >= revSz) {
                    res.push([c[0], openP, Math.max(openP, curExtreme), Math.min(openP, curExtreme), curExtreme, c[5] || 0]);
                    openP = curExtreme; curExtreme = c[4]; dir = -1;
                  }
                } else {
                  if (c[4] <= curExtreme) curExtreme = c[4];
                  else if (c[4] - curExtreme >= revSz) {
                    res.push([c[0], openP, Math.max(openP, curExtreme), Math.min(openP, curExtreme), curExtreme, c[5] || 0]);
                    openP = curExtreme; curExtreme = c[4]; dir = 1;
                  }
                }
              }
              res.push([src[src.length - 1][0], openP, Math.max(openP, curExtreme), Math.min(openP, curExtreme), curExtreme, src[src.length - 1][5] || 0]);
              return res;
            };
            let out = buildKagi(Math.max(1e-8, Math.min(avgTr * 1.4, span / 32)));
            if (out.length < 18) out = buildKagi(Math.max(1e-8, span / 60));
            return out.length >= 2 ? out : src;
          }
          return src;
        };
        let divRaw = rawCandles;
        if (this.indicators.dividendAdjusted && Array.isArray(rawCandles) && rawCandles.length && Array.isArray(this.corporateEvents)) {
          const divs = this.corporateEvents.filter(ev => ev && ev.type === 'D' && ev.ts).map(ev => {
            const amt = parseFloat(String(ev.label || '').replace(/[^0-9.]/g, '')) || 0;
            return { ts: ev.ts, amt };
          }).filter(d => d.amt > 0);
          if (divs.length > 0) {
            divRaw = rawCandles.map(c => [...c]);
            divs.forEach(dv => {
              let refIdx = -1;
              for (let k = 0; k < divRaw.length; k++) if (divRaw[k][0] >= dv.ts) { refIdx = k; break; }
              if (refIdx > 0 && divRaw[refIdx][4] > dv.amt) {
                const factor = (divRaw[refIdx][4] - dv.amt) / divRaw[refIdx][4];
                for (let j = 0; j < refIdx; j++) {
                  divRaw[j][1] *= factor; divRaw[j][2] *= factor; divRaw[j][3] *= factor; divRaw[j][4] *= factor;
                }
              }
            });
          }
        }
        const candles = (!divRaw || divRaw.length === 0) ? divRaw : transformSpecialChartData(divRaw, this.chartType);

        if (!candles || candles.length === 0) {
          this._mainDrawnBaseKey = null;
          mainCtx.fillStyle = '#000000';
          mainCtx.fillRect(0, 0, w, h);
          if (this.overlayCanvas && this.overlayCtx) {
            const ovDpr = this.dpr || window.devicePixelRatio || 1;
            this.overlayCtx.setTransform(ovDpr, 0, 0, ovDpr, 0, 0);
            this.overlayCtx.clearRect(0, 0, w, h);
          }
          this.cellEl.classList.remove('has-candles');
          if (app.replay && app.replay.active) {
            if (this.watermark) this.watermark.innerText = '';
            ctx.fillStyle = '#6b7280';
            ctx.font = '13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('No candle data for selected replay date.', chartW / 2, chartH / 2);
          } else if (this.symbol) {
            const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(this.symbol) : (this.symbol || '');
            if (this.watermark && !this.watermark.innerText) {
              this.watermark.innerText = `Loading ${disp} ${this.formatTFLabel()}...`;
            }
            ctx.fillStyle = '#787b86';
            ctx.font = '13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`Loading ${disp}...`, chartW / 2, chartH / 2);
          } else {
            if (this.watermark) this.watermark.innerText = '';
          }
          return;
        }

        if (this.watermark) this.watermark.innerText = '';
        this.cellEl.classList.add('has-candles');

        const total = candles.length;
        const subKeys = [];
        if (this.indicators.rsi) subKeys.push('rsi');
        if (this.indicators.macd) subKeys.push('macd');
        if (this.indicators.stochRsi) subKeys.push('stochRsi');
        if (this.indicators.atr) subKeys.push('atr');
        if (this.indicators.stoch) subKeys.push('stoch');
        if (this.indicators.cci) subKeys.push('cci');
        if (this.indicators.willr) subKeys.push('willr');
        if (this.indicators.adx) subKeys.push('adx');
        if (this.indicators.obv) subKeys.push('obv');
        if (this.indicators.cmf) subKeys.push('cmf');
        if (this.indicators.finPane) subKeys.push('finPane');
        if (this.proIndicators && window.PRO_IND_MAP) {
          this.proIndicators.forEach(pid => {
            if (window.PRO_IND_MAP[pid] && window.PRO_IND_MAP[pid].pane === 'sub') subKeys.push('pro:' + pid);
          });
        }
        if (this.customPlot && this.customPlot.overlay === false) {
          subKeys.push('pineSub');
        }

        if (subKeys.length > 0 && totalAvailH > 180) {
          const ordered = [];
          (this.subPaneOrder || []).forEach(k => {
            if (subKeys.includes(k) && !ordered.includes(k)) ordered.push(k);
          });
          subKeys.forEach(k => {
            if (!ordered.includes(k)) ordered.push(k);
          });
          this.subPaneOrder = ordered;

          const frac = Math.min(0.58, ordered.length === 1 ? 0.22 : (0.20 + ordered.length * 0.08));
          const defaultTotalSubH = Math.min(Math.round(totalAvailH * frac), totalAvailH - 110);
          const defaultEachH = Math.max(48, Math.floor(defaultTotalSubH / ordered.length));
          let rawHeights = ordered.map(k => {
            const custom = Number(this.subPaneHeights && this.subPaneHeights[k]);
            return (Number.isFinite(custom) && custom >= 48) ? custom : defaultEachH;
          });
          const maxTotalSubH = Math.max(48 * ordered.length, totalAvailH - 110);
          const sumRaw = rawHeights.reduce((a, b) => a + b, 0);
          if (sumRaw > maxTotalSubH && sumRaw > 0) {
            const scale = maxTotalSubH / sumRaw;
            rawHeights = rawHeights.map(h => Math.max(48, Math.floor(h * scale)));
          }
          const finalTotalSubH = rawHeights.reduce((a, b) => a + b, 0);
          chartH = Math.max(110, totalAvailH - finalTotalSubH);
          let curTop = chartH;
          ordered.forEach((key, idx) => {
            const hPane = (idx === ordered.length - 1) ? Math.max(48, totalAvailH - curTop) : rawHeights[idx];
            this.subPanes.push({ key, top: curTop, height: hPane });
            curTop += hPane;
          });
        }
        this.chartH = chartH;

        const step = this.candleWidth + (this.candleWidth >= 3 ? this.candleGap : 0);
        const minScroll = this.getMinScroll(canvasChartW, step);
        const maxScroll = Math.max(0, total - 2);
        this.scrollOffset = Math.max(minScroll, Math.min(maxScroll, this.scrollOffset));
        chartW = this.scrollOffset < 0 ? Math.max(80, canvasChartW - (-this.scrollOffset) * step) : canvasChartW;

        const visibleCount = Math.min(total, Math.ceil(chartW / Math.max(0.0001, step)) + 2);
        const endIndex = Math.min(total - 1, total - 1 - Math.max(0, this.scrollOffset));
        const startIndex = Math.max(0, endIndex - visibleCount);
        if (startIndex <= 60 && typeof window.maybeLoadMoreChartHistory === 'function') {
          window.maybeLoadMoreChartHistory(this);
        }

        const baseCandle = candles[startIndex] || candles[0];
        this.scaleBasePrice = (baseCandle && baseCandle[4]) ? baseCandle[4] : 1;

        let minP = Infinity, maxP = -Infinity, maxVol = 0;
        let minT = Infinity, maxT = -Infinity;
        for (let i = startIndex; i <= endIndex; i++) {
          const c = candles[i];
          if (c[2] > maxP) maxP = c[2];
          if (c[3] < minP) minP = c[3];
          if (c[5] > maxVol) maxVol = c[5];
          const tHigh = this.transformPrice(c[2]);
          const tLow = this.transformPrice(c[3]);
          if (Number.isFinite(tHigh) && tHigh > maxT) maxT = tHigh;
          if (Number.isFinite(tLow) && tLow < minT) minT = tLow;
        }

        if (minP === Infinity) { minP = 0; maxP = 100; }
        const pRange = (maxP - minP) || Math.max(2, Math.abs(maxP) * 0.008);
        const isGrid = (app.layout && app.layout !== '1');
        const topHeadroom = isGrid ? 0.38 : 0.24;
        const botHeadroom = 0.08;
        this.minP = minP - pRange * botHeadroom;
        this.maxP = maxP + pRange * topHeadroom;

        if (minT === Infinity || maxT === -Infinity) { minT = 0; maxT = 100; }
        this._alignedCompares = [];
        if (Array.isArray(this.compareSymbols) && this.compareSymbols.length > 0 && typeof alignCompareSeries === 'function') {
          this.compareSymbols.forEach(comp => {
            if (!comp || !Array.isArray(comp.candles) || comp.candles.length === 0) return;
            const aligned = alignCompareSeries(candles, comp.candles, startIndex, endIndex);
            this._alignedCompares.push({ comp, aligned });
            if (this.scaleMode === 'percent' && aligned.basePrice > 0) {
              for (let i = startIndex; i <= endIndex; i++) {
                const val = aligned.values[i];
                if (val !== null && Number.isFinite(val)) {
                  const pct = ((val - aligned.basePrice) / aligned.basePrice) * 100;
                  if (pct > maxT) maxT = pct;
                  if (pct < minT) minT = pct;
                }
              }
            }
          });
        }
        const tRange = (maxT - minT) || Math.max(1e-6, Math.abs(maxT) * 0.008) || 1;
        this.minT = minT - tRange * botHeadroom;
        this.maxT = maxT + tRange * topHeadroom;
        if (!this.autoPriceScale && Number.isFinite(this.manualMinT) && Number.isFinite(this.manualMaxT) && this.manualMaxT > this.manualMinT) {
          this.minT = this.manualMinT;
          this.maxT = this.manualMaxT;
        }

        const dpr = this.dpr || window.devicePixelRatio || 1;
        const lastC = candles[total - 1];
        const lastCandle = lastC;
        const subUiHover = Boolean(this.draggingSubPane || this.findSubPaneBorderAt(this.mouseX, this.mouseY) || this.findSubPaneButtonAt(this.mouseX, this.mouseY));
        const econHover = Array.isArray(this._econHitBoxes) && this._econHitBoxes.some(b => Math.hypot(this.mouseX - b.ex, this.mouseY - b.ey) <= 11);
        const baseKey = JSON.stringify([
          w, h, dpr, this.symbol, this.timeframe, this.chartType, this.scaleMode,
          Math.round(this.scrollOffset), Number(this.candleWidth.toFixed(2)),
          this.autoPriceScale, this.manualMinT, this.manualMaxT,
          total, lastC ? lastC[0] : 0, lastC ? lastC[2] : 0, lastC ? lastC[3] : 0, lastC ? lastC[4] : 0,
          this.indicators, this.indConfig, Array.from(this.proIndicators || []),
          this.subPaneOrder, this.subPaneHeights,
          (this.compareSymbols || []).length, this.customPlot ? (this.customPlot.title || 1) : 0,
          Boolean(app.replay && app.replay.active), Boolean(app.showSessions),
          subUiHover, econHover
        ]);

        let usedCachedBase = false;
        const mainDimSig = `${this.canvas.width}x${this.canvas.height}`;
        if (this._baseCanvas && this._baseKey === baseKey && !econHover && !subUiHover) {
          if (this.overlayCanvas && this.overlayCtx) {
            if (this._mainDrawnBaseKey !== baseKey || this._mainDrawnDims !== mainDimSig) {
              ctx.drawImage(this._baseCanvas, 0, 0, w, h);
              this._mainDrawnBaseKey = baseKey;
              this._mainDrawnDims = mainDimSig;
            }
          } else {
            ctx.drawImage(this._baseCanvas, 0, 0, w, h);
          }
          usedCachedBase = true;
        } else {
          if (!this._baseCanvas) this._baseCanvas = document.createElement('canvas');
          const reqW = Math.max(1, Math.round(w * dpr));
          const reqH = Math.max(1, Math.round(h * dpr));
          if (this._baseCanvas.width !== reqW || this._baseCanvas.height !== reqH) {
            this._baseCanvas.width = reqW;
            this._baseCanvas.height = reqH;
          }
          const baseCtx = this._baseCanvas.getContext('2d');
          baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          baseCtx.fillStyle = '#000000';
          baseCtx.fillRect(0, 0, w, h);
          this.ctx = baseCtx;
          ctx = baseCtx;
        }

        if (!usedCachedBase) {
        // OLED Black Grid
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#0e1117';
        ctx.fillStyle = '#717886';
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';

        const tickCount = 6;
        const tStep = (this.maxT - this.minT) / tickCount;
        for (let i = 0; i <= tickCount; i++) {
          const tVal = this.minT + i * tStep;
          const p = this.inverseTransformPrice(tVal);
          const y = Math.round(this.priceToY(p));
          if (y >= 0 && y <= chartH) {
            if (this.indicators.hGrid === true) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(canvasChartW, y);
              ctx.stroke();
            }

            ctx.textAlign = 'left';
            const yLbl = this.scaleMode === 'percent'
              ? `${tVal >= 0 ? '+' : ''}${tVal.toFixed(2)}%`
              : formatPrice(p, this.symbol);
            if (y >= 11 && y <= chartH - 6) {
              ctx.fillText(yLbl, canvasChartW + 6, y + 4);
            }
          }
        }

        const axisTicks = buildTimeAxisTicks(candles, startIndex, endIndex, this.timeframe, chartW, step);
        ctx.textAlign = 'center';
        for (let tIdx = 0; tIdx < axisTicks.length; tIdx++) {
          const tick = axisTicks[tIdx];
          if (this.indicators.vGrid === true) {
            ctx.beginPath();
            ctx.moveTo(tick.x, 0);
            ctx.lineTo(tick.x, h - this.timeScaleHeight);
            ctx.stroke();
          }
          if (tick.kind === 'year') {
            ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
            ctx.fillStyle = '#d1d4dc';
          } else if (tick.kind === 'month') {
            ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
            ctx.fillStyle = '#b2b5be';
          } else if (tick.kind === 'day' && this.timeframe < 1440) {
            ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
            ctx.fillStyle = '#9ca3af';
          } else {
            ctx.font = '11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
            ctx.fillStyle = '#787b86';
          }
          ctx.fillText(tick.label, tick.x, h - 8);
        }
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
        ctx.fillStyle = '#717886';

        // Clip Main Price Area (Sessions, Candles, Overlays) above Sub-Panes
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, canvasChartW, chartH);
        ctx.clip();

        if (app.showSessions && this.timeframe < 1440) {
          this.renderSessions(ctx, candles, startIndex, endIndex, chartW, chartH, step);
        }

        if (app.showCorporateEvents !== false && Array.isArray(this.corporateEvents) && this.corporateEvents.length > 0) {
          this.corporateEvents.forEach(ev => {
            const idx = this.getTsCandleIndex(ev.ts, candles);
            if (!Number.isFinite(idx) || idx < startIndex || idx > endIndex) return;
            const ex = Math.round(chartW - (endIndex - idx + 0.5) * step);
            const ey = chartH - 14;
            ctx.save();
            ctx.beginPath();
            ctx.arc(ex, ey, 8, 0, Math.PI * 2);
            ctx.fillStyle = ev.type === 'S' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(56, 189, 248, 0.22)';
            ctx.fill();
            ctx.strokeStyle = ev.type === 'S' ? '#f59e0b' : '#38bdf8';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 9px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ev.type || 'E', ex, ey);
            ctx.restore();
          });
        }

        // Feature #3: High/Medium Impact Economic Calendar Timeline Markers
        this._econHitBoxes = [];
        if (app.showEconMarkers !== false && Array.isArray(app.econEvents) && app.econEvents.length > 0 && candles.length > 0) {
          const minVisTs = candles[startIndex][0] - 86400;
          const maxVisTs = candles[endIndex][0] + 86400;
          const hoveredBoxes = [];
          app.econEvents.forEach(ev => {
            const evTs = Number(ev && (ev.ts || ev.tsSec));
            if (!evTs || evTs < minVisTs || evTs > maxVisTs) return;
            if (ev.impact === 'Low') return;
            const idx = this.getTsCandleIndex(evTs, candles);
            if (!Number.isFinite(idx) || idx < startIndex - 1 || idx > endIndex + 1) return;
            const ex = Math.round(chartW - (endIndex - idx + 0.5) * step);
            const ey = (app.showCorporateEvents !== false && Array.isArray(this.corporateEvents) && this.corporateEvents.length > 0) ? (chartH - 32) : (chartH - 14);
            const isHigh = ev.impact === 'High';
            ctx.save();
            ctx.beginPath();
            ctx.arc(ex, ey, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = isHigh ? 'rgba(239, 68, 68, 0.28)' : 'rgba(245, 158, 11, 0.22)';
            ctx.fill();
            ctx.strokeStyle = isHigh ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', ex, ey + 0.5);
            ctx.restore();
            this._econHitBoxes.push({ ex, ey, ev });
            if (this.mouseX >= 0 && Math.hypot(this.mouseX - ex, this.mouseY - ey) <= 11) {
              hoveredBoxes.push({ ex, ey, ev });
            }
          });
          if (hoveredBoxes.length > 0) {
            const { ex, ey, ev } = hoveredBoxes[0];
            ctx.save();
            const txt1 = `${ev.country || ''} • ${ev.impact || 'News'} • ${ev.title || ''}`;
            const txt2 = `Fcst: ${ev.forecast || '--'} | Prev: ${ev.previous || '--'}`;
            ctx.font = 'bold 10.5px sans-serif';
            const bw = Math.min(280, Math.max(ctx.measureText(txt1).width, ctx.measureText(txt2).width) + 18);
            const bx = Math.max(8, Math.min(canvasChartW - bw - 8, ex - bw / 2));
            const by = Math.max(8, ey - 46);
            ctx.fillStyle = 'rgba(13, 17, 26, 0.95)';
            ctx.strokeStyle = ev.impact === 'High' ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, bw, 36);
            ctx.strokeRect(bx, by, bw, 36);
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(txt1.slice(0, 42), bx + 8, by + 6);
            ctx.font = '10px monospace';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText(txt2, bx + 8, by + 20);
            ctx.restore();
          }
        }

        const candleData = candles;
        const lineLikeTypes = ['line', 'stepline', 'linemarkers', 'area', 'hlcarea', 'baseline', 'baselinestep', 'kagi'];

        if (lineLikeTypes.includes(this.chartType)) {
          if (this.chartType === 'baseline' || this.chartType === 'baselinestep') {
            const midPrice = candleData[startIndex] ? candleData[startIndex][4] : candleData[0][4];
            const midY = this.priceToY(midPrice);
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(148,163,184,0.45)';
            ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(chartW, midY); ctx.stroke();
            ctx.setLineDash([]);
            ctx.save();
            ctx.beginPath(); ctx.rect(0, 0, chartW, Math.max(0, midY)); ctx.clip();
            ctx.beginPath();
            for (let i = startIndex; i <= endIndex; i++) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y = this.priceToY(candleData[i][4]);
              if (i === startIndex) ctx.moveTo(x, y); else if (this.chartType === 'baselinestep') { ctx.lineTo(x, this.priceToY(candleData[i - 1][4])); ctx.lineTo(x, y); } else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#089981'; ctx.lineWidth = 2; ctx.stroke();
            ctx.lineTo(Math.round(chartW - (endIndex - endIndex + 0.5) * step), midY);
            ctx.lineTo(Math.round(chartW - (endIndex - startIndex + 0.5) * step), midY);
            ctx.closePath();
            ctx.fillStyle = 'rgba(8, 153, 129, 0.22)'; ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.beginPath(); ctx.rect(0, midY, chartW, Math.max(0, chartH - midY)); ctx.clip();
            ctx.beginPath();
            for (let i = startIndex; i <= endIndex; i++) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y = this.priceToY(candleData[i][4]);
              if (i === startIndex) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#f23645'; ctx.lineWidth = 2; ctx.stroke();
            ctx.lineTo(Math.round(chartW - (endIndex - endIndex + 0.5) * step), midY);
            ctx.lineTo(Math.round(chartW - (endIndex - startIndex + 0.5) * step), midY);
            ctx.closePath();
            ctx.fillStyle = 'rgba(242, 54, 69, 0.22)'; ctx.fill();
            ctx.restore();
            ctx.restore();
          } else if (this.chartType === 'hlcarea') {
            ctx.beginPath();
            for (let i = startIndex; i <= endIndex; i++) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y = this.priceToY(candleData[i][2]);
              if (i === startIndex) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            for (let i = endIndex; i >= startIndex; i--) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              ctx.lineTo(x, this.priceToY(candleData[i][3]));
            }
            ctx.closePath();
            ctx.fillStyle = 'rgba(41, 98, 255, 0.18)';
            ctx.fill();
            ctx.beginPath();
            for (let i = startIndex; i <= endIndex; i++) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y = this.priceToY(candleData[i][4]);
              if (i === startIndex) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
          } else if (this.chartType === 'kagi') {
            for (let i = Math.max(startIndex + 1, 1); i <= endIndex; i++) {
              const x0 = Math.round(chartW - (endIndex - (i - 1) + 0.5) * step);
              const x1 = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y0 = this.priceToY(candleData[i - 1][4]);
              const y1 = this.priceToY(candleData[i][4]);
              const isUpK = candleData[i][4] >= candleData[i - 1][4];
              ctx.strokeStyle = isUpK ? '#089981' : '#f23645';
              ctx.lineWidth = isUpK ? 2.6 : 1.6;
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(x1, y0);
              ctx.lineTo(x1, y1);
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            let started = false;
            let prevY = 0;
            for (let i = startIndex; i <= endIndex; i++) {
              const x = Math.round(chartW - (endIndex - i + 0.5) * step);
              const y = this.priceToY(candleData[i][4]);
              if (!started) { ctx.moveTo(x, y); started = true; }
              else if (this.chartType === 'stepline') {
                ctx.lineTo(x, prevY);
                ctx.lineTo(x, y);
              } else {
                ctx.lineTo(x, y);
              }
              prevY = y;
            }
            if (this.chartType === 'area' && started) {
              const xEnd = Math.round(chartW - (endIndex - endIndex + 0.5) * step);
              const xStart = Math.round(chartW - (endIndex - startIndex + 0.5) * step);
              ctx.lineTo(xEnd, chartH);
              ctx.lineTo(xStart, chartH);
              ctx.closePath();
              const grad = ctx.createLinearGradient(0, 0, 0, chartH);
              grad.addColorStop(0, 'rgba(41, 98, 255, 0.35)');
              grad.addColorStop(1, 'rgba(41, 98, 255, 0.0)');
              ctx.fillStyle = grad;
              ctx.fill();
              ctx.beginPath();
              started = false;
              for (let i = startIndex; i <= endIndex; i++) {
                const x = Math.round(chartW - (endIndex - i + 0.5) * step);
                const y = this.priceToY(candleData[i][4]);
                if (!started) { ctx.moveTo(x, y); started = true; }
                else ctx.lineTo(x, y);
              }
            }
            if (this.chartType !== 'kagi') {
              ctx.strokeStyle = '#2962ff';
              ctx.lineWidth = 2;
              ctx.stroke();
            }

            if (this.chartType === 'linemarkers') {
              ctx.fillStyle = '#60a5fa';
              for (let i = startIndex; i <= endIndex; i++) {
                const x = Math.round(chartW - (endIndex - i + 0.5) * step);
                const y = this.priceToY(candleData[i][4]);
                ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
        } else if (step >= 2.5) {
          if (this.indicators.volume && maxVol > 0) {
            const volAreaH = chartH * 0.18;
            for (let i = startIndex; i <= endIndex; i++) {
              const c = candleData[i];
              const x = Math.round(chartW - (endIndex - i + 1) * step);
              const isUp = c[4] >= c[1];
              const vH = (c[5] / maxVol) * volAreaH;
              ctx.fillStyle = isUp ? 'rgba(8, 153, 129, 0.22)' : 'rgba(242, 54, 69, 0.22)';
              ctx.fillRect(x, chartH - vH, Math.max(1, Math.round(this.candleWidth)), vH);
            }
          }

          // HD TradingView Candlestick Renderer (Pixel-perfect wicks & borders)
          for (let i = startIndex; i <= endIndex; i++) {
            const c = candleData[i];
            const xFloat = chartW - (endIndex - i + 1) * step;
            const bodyX = Math.round(xFloat);
            const bodyW = Math.max(1, Math.round(this.candleWidth));
            const wickX = Math.floor(bodyX + bodyW / 2) + 0.5;

            const openY = this.priceToY(c[1]);
            const highY = this.priceToY(c[2]);
            const lowY = this.priceToY(c[3]);
            const closeY = this.priceToY(c[4]);

            const isUp = c[4] >= c[1];
            const pineBarCol = (this.customPlot && Array.isArray(this.customPlot.barcolors)) ? this.customPlot.barcolors[i] : null;
            const bodyColor = pineBarCol || (isUp ? '#089981' : '#f23645');
            const wickColor = pineBarCol || (isUp ? '#26a69a' : '#f23645');
            const borderColor = pineBarCol || (isUp ? '#26a69a' : '#f23645');

            // 1. Razor-sharp 1px HD Wick (skip for PnF & Columns)
            if (this.chartType !== 'pnf' && this.chartType !== 'columns') {
              ctx.strokeStyle = wickColor;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(wickX, Math.round(highY));
              ctx.lineTo(wickX, Math.round(lowY));
              ctx.stroke();
            }

            // 2. Crisp HD Candle Body
            const topY = Math.round(Math.min(openY, closeY));
            const bottomY = Math.round(Math.max(openY, closeY));
            const rawH = bottomY - topY;
            const bodyH = Math.max(1, rawH);

            if (this.chartType === 'bars' || this.chartType === 'hlc') {
              const tickHalf = Math.max(2, Math.floor(bodyW / 2));
              ctx.strokeStyle = bodyColor;
              ctx.lineWidth = 1.5;
              if (this.chartType === 'bars') {
                ctx.beginPath(); ctx.moveTo(wickX - tickHalf, Math.round(openY)); ctx.lineTo(wickX, Math.round(openY)); ctx.stroke();
              }
              ctx.beginPath(); ctx.moveTo(wickX, Math.round(closeY)); ctx.lineTo(wickX + tickHalf, Math.round(closeY)); ctx.stroke();
            } else if (this.chartType === 'columns') {
              ctx.fillStyle = isUp ? 'rgba(8, 153, 129, 0.78)' : 'rgba(242, 54, 69, 0.78)';
              const colH = Math.max(1, chartH - Math.round(closeY));
              ctx.fillRect(bodyX, Math.round(closeY), bodyW, colH);
            } else if (this.chartType === 'highlow') {
              ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
              ctx.strokeStyle = '#38bdf8';
              const hlTop = Math.round(highY);
              const hlH = Math.max(2, Math.round(lowY) - hlTop);
              ctx.fillRect(bodyX, hlTop, bodyW, hlH);
              ctx.strokeRect(bodyX + 0.5, hlTop + 0.5, Math.max(1, bodyW - 1), Math.max(1, hlH - 1));
            } else if (this.chartType === 'pnf') {
              ctx.strokeStyle = bodyColor;
              ctx.lineWidth = 1.5;
              const cellSz = Math.max(5, Math.min(bodyW, 12));
              const count = Math.max(1, Math.min(24, Math.floor(bodyH / cellSz)));
              for (let r = 0; r < count; r++) {
                const cy = topY + (r + 0.5) * (bodyH / count);
                const rad = Math.max(2, (cellSz - 2) * 0.45);
                ctx.beginPath();
                if (isUp) {
                  ctx.moveTo(wickX - rad, cy - rad); ctx.lineTo(wickX + rad, cy + rad);
                  ctx.moveTo(wickX + rad, cy - rad); ctx.lineTo(wickX - rad, cy + rad);
                } else {
                  ctx.arc(wickX, cy, rad, 0, Math.PI * 2);
                }
                ctx.stroke();
              }
            } else if (this.chartType === 'volcandles') {
              const volRatio = maxVol > 0 ? Math.max(0.35, Math.min(1.65, 0.45 + (c[5] / maxVol) * 1.2)) : 1;
              const vw = Math.max(1, Math.round(bodyW * volRatio));
              const vx = Math.round(wickX - vw * 0.5);
              ctx.fillStyle = bodyColor;
              ctx.fillRect(vx, topY, vw, bodyH);
            } else if (this.chartType === 'hollowbars') {
              ctx.fillStyle = '#000000';
              ctx.fillRect(bodyX, topY, bodyW, bodyH);
              ctx.strokeStyle = borderColor;
              ctx.lineWidth = 1.4;
              ctx.strokeRect(bodyX + 0.5, topY + 0.5, Math.max(1, bodyW - 1), Math.max(1, bodyH - 1));
            } else if (this.chartType === 'hollow' && isUp) {
              ctx.fillStyle = '#000000';
              ctx.fillRect(bodyX, topY, bodyW, bodyH);
              ctx.strokeStyle = borderColor;
              ctx.lineWidth = 1;
              ctx.strokeRect(bodyX + 0.5, topY + 0.5, Math.max(1, bodyW - 1), Math.max(1, bodyH - 1));
            } else {
              ctx.fillStyle = bodyColor;
              ctx.fillRect(bodyX, topY, bodyW, bodyH);

              if (bodyW >= 4 && bodyH >= 2) {
                ctx.strokeStyle = borderColor;
                ctx.lineWidth = 1;
                ctx.strokeRect(bodyX + 0.5, topY + 0.5, bodyW - 1, bodyH - 1);
              }
            }
          }
        } else {
          // Narrow / High-density candle renderer (1px line per candle, downsampled at extreme zoom-out)
          const denseStride = step < 0.8 ? Math.max(1, Math.floor(0.8 / Math.max(0.0001, step))) : 1;
          if (this.indicators.volume && maxVol > 0) {
            const volAreaH = chartH * 0.18;
            for (let i = startIndex; i <= endIndex; i += denseStride) {
              const c = candleData[i];
              const snapX = Math.floor(chartW - (endIndex - i + 0.5) * step);
              if (snapX < 0 || snapX > chartW) continue;
              const isUp = c[4] >= c[1];
              const vH = (c[5] / maxVol) * volAreaH;
              ctx.fillStyle = isUp ? 'rgba(8, 153, 129, 0.22)' : 'rgba(242, 54, 69, 0.22)';
              ctx.fillRect(snapX, chartH - vH, Math.max(1, Math.round(step * denseStride)), vH);
            }
          }

          ctx.lineWidth = 1;
          for (let i = startIndex; i <= endIndex; i += denseStride) {
            const c = candleData[i];
            const snapX = Math.floor(chartW - (endIndex - i + 0.5) * step) + 0.5;
            if (snapX < 0 || snapX > chartW) continue;
            ctx.strokeStyle = c[4] >= c[1] ? '#089981' : '#f23645';
            ctx.beginPath();
            ctx.moveTo(snapX, Math.round(this.priceToY(c[2])));
            ctx.lineTo(snapX, Math.round(this.priceToY(c[3])));
            ctx.stroke();
          }
        }

        // Overlay Indicators
        const cfg = this.indConfig || {};
        if (this.indicators.bollinger && typeof calcBollinger === 'function') {
          const bb = calcBollinger(candles, cfg.bbPeriod || 20, cfg.bbMult || 2);
          ctx.beginPath();
          const upPts = [];
          const loPts = [];
          for (let i = startIndex; i <= endIndex; i++) {
            if (bb.upper[i] !== null && bb.lower[i] !== null) {
              const bx = chartW - (endIndex - i + 0.5) * step;
              upPts.push([bx, this.priceToY(bb.upper[i])]);
              loPts.push([bx, this.priceToY(bb.lower[i])]);
            }
          }
          if (upPts.length >= 2) {
            ctx.beginPath();
            ctx.moveTo(upPts[0][0], upPts[0][1]);
            for (let k = 1; k < upPts.length; k++) ctx.lineTo(upPts[k][0], upPts[k][1]);
            for (let k = loPts.length - 1; k >= 0; k--) ctx.lineTo(loPts[k][0], loPts[k][1]);
            ctx.closePath();
            ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
            ctx.fill();
          }
          this.drawSeries(bb.upper, startIndex, endIndex, chartW, step, 'rgba(59, 130, 246, 0.8)', 1.2);
          this.drawSeries(bb.mid, startIndex, endIndex, chartW, step, 'rgba(148, 163, 184, 0.65)', 1);
          this.drawSeries(bb.lower, startIndex, endIndex, chartW, step, 'rgba(59, 130, 246, 0.8)', 1.2);
        }
        if (this.indicators.vwap && typeof calcVWAP === 'function') {
          this.drawSeries(calcVWAP(candles), startIndex, endIndex, chartW, step, '#14b8a6', 1.7);
        }
        if (this.indicators.supertrend && typeof calcSuperTrend === 'function') {
          const st = calcSuperTrend(candles, cfg.stPeriod || 10, cfg.stMult || 3);
          ctx.lineWidth = 1.8;
          for (let i = Math.max(startIndex + 1, 1); i <= endIndex; i++) {
            const v0 = st.values[i - 1], v1 = st.values[i];
            if (v0 === null || v1 === null) continue;
            if (st.dir[i] !== st.dir[i - 1]) continue;
            const x0 = chartW - (endIndex - (i - 1) + 0.5) * step;
            const x1 = chartW - (endIndex - i + 0.5) * step;
            ctx.strokeStyle = st.dir[i] === 1 ? '#22c55e' : '#ef4444';
            ctx.beginPath();
            ctx.moveTo(x0, this.priceToY(v0));
            ctx.lineTo(x1, this.priceToY(v1));
            ctx.stroke();
          }
        }
        // Smart Money Concepts (BOS, CHoCH, FVG, Order Blocks)
        if (this.indicators.smc && typeof detectSMC === 'function') {
          const smc = detectSMC(candles);
          ctx.save();
          // Order Blocks (OB)
          if (smc.orderBlocks) {
            smc.orderBlocks.forEach(ob => {
              if (ob.endIdx < startIndex || ob.idx > endIndex) return;
              const x0 = chartW - (endIndex - ob.idx + 0.5) * step;
              const x1 = chartW - (endIndex - Math.min(endIndex, ob.endIdx) + 0.5) * step;
              const yTop = Math.min(this.priceToY(ob.top), this.priceToY(ob.bottom));
              const yBottom = Math.max(this.priceToY(ob.top), this.priceToY(ob.bottom));
              const boxW = Math.max(step * 2, x1 - x0);
              const boxH = Math.max(3, yBottom - yTop);
              ctx.fillStyle = ob.dir === 'bull' ? 'rgba(16, 185, 129, 0.18)' : 'rgba(239, 68, 68, 0.18)';
              ctx.strokeStyle = ob.dir === 'bull' ? 'rgba(16, 185, 129, 0.65)' : 'rgba(239, 68, 68, 0.65)';
              ctx.lineWidth = 1;
              ctx.fillRect(x0, yTop, boxW, boxH);
              ctx.strokeRect(x0, yTop, boxW, boxH);
              ctx.fillStyle = ob.dir === 'bull' ? '#10b981' : '#f43f5e';
              ctx.font = 'bold 9px sans-serif';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'top';
              ctx.fillText(ob.type, x0 + 4, yTop + 3);
            });
          }
          // Fair Value Gaps (FVG)
          smc.fvgs.forEach(fvg => {
            if (fvg.idx < startIndex - 1 || fvg.idx > endIndex + 1) return;
            const x = chartW - (endIndex - fvg.idx + 0.5) * step;
            const yTop = Math.min(this.priceToY(fvg.top), this.priceToY(fvg.bottom));
            const yBottom = Math.max(this.priceToY(fvg.top), this.priceToY(fvg.bottom));
            const boxH = Math.max(2, yBottom - yTop);
            const boxW = step * 3;
            ctx.fillStyle = fvg.dir === 'bull' ? 'rgba(34, 197, 94, 0.16)' : 'rgba(239, 68, 68, 0.16)';
            ctx.strokeStyle = fvg.dir === 'bull' ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)';
            ctx.lineWidth = 1;
            ctx.fillRect(x - step * 0.5, yTop, boxW, boxH);
            ctx.strokeRect(x - step * 0.5, yTop, boxW, boxH);
            ctx.fillStyle = fvg.dir === 'bull' ? '#22c55e' : '#ef4444';
            ctx.font = 'bold 9px sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('FVG', x + step, yTop + 3);
          });
          // BOS & CHoCH Structure Breaks
          smc.breaks.forEach(brk => {
            if (brk.toIdx < startIndex || brk.fromIdx > endIndex) return;
            const x0 = chartW - (endIndex - brk.fromIdx + 0.5) * step;
            const x1 = chartW - (endIndex - brk.toIdx + 0.5) * step;
            const y = this.priceToY(brk.price);
            const isChoch = brk.type === 'CHoCH';
            const lineColor = isChoch ? '#f59e0b' : (brk.dir === 'bull' ? '#10b981' : '#f43f5e');
            const bgColor = isChoch ? '#78350f' : (brk.dir === 'bull' ? '#065f46' : '#881337');
            ctx.strokeStyle = lineColor;
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();
            ctx.setLineDash([]);
            const midX = (x0 + x1) / 2;
            const bWidth = isChoch ? 38 : 28;
            ctx.fillStyle = bgColor;
            ctx.fillRect(midX - bWidth / 2, y - 7, bWidth, 14);
            ctx.strokeStyle = lineColor;
            ctx.strokeRect(midX - bWidth / 2, y - 7, bWidth, 14);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(brk.type, midX, y);
          });
          ctx.restore();
        }

        // Candlestick & Geometric Chart Patterns (Double Top/Bottom, H&S, Hammer, Engulfing)
        if (this.indicators.candlePatterns && typeof detectCandlePatterns === 'function') {
          const pats = detectCandlePatterns(candles);
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          // Geometric Chart Patterns (Double Top/Bottom, H&S, Inv H&S, Triangles, Flags)
          if (pats.chartPatterns) {
            pats.chartPatterns.forEach(cp => {
              const strokeCol = cp.dir === 'bull' ? '#38bdf8' : (cp.dir === 'bear' ? '#f43f5e' : '#f59e0b');
              if (Array.isArray(cp.lines) && cp.lines.length > 0) {
                const allPts = cp.lines.flat();
                const minIdx = Math.min(...allPts.map(pt => pt.idx));
                const maxIdx = Math.max(...allPts.map(pt => pt.idx));
                if (maxIdx < startIndex || minIdx > endIndex) return;
                ctx.strokeStyle = strokeCol;
                ctx.lineWidth = 1.5;
                ctx.setLineDash([5, 3]);
                cp.lines.forEach(([ptA, ptB]) => {
                  const xa = chartW - (endIndex - ptA.idx + 0.5) * step;
                  const xb = chartW - (endIndex - ptB.idx + 0.5) * step;
                  ctx.beginPath();
                  ctx.moveTo(xa, this.priceToY(ptA.price));
                  ctx.lineTo(xb, this.priceToY(ptB.price));
                  ctx.stroke();
                });
                ctx.setLineDash([]);
                const lx = chartW - (endIndex - maxIdx + 0.5) * step;
                const avgP = allPts.reduce((s, p) => s + p.price, 0) / allPts.length;
                const ly = this.priceToY(avgP) + (cp.dir === 'bull' ? 14 : -14);
                const txt = '📐 ' + cp.label;
                ctx.font = 'bold 9px sans-serif';
                const tw = ctx.measureText(txt).width + 10;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(lx - tw / 2, ly - 8, tw, 16);
                ctx.strokeStyle = strokeCol;
                ctx.strokeRect(lx - tw / 2, ly - 8, tw, 16);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(txt, lx, ly);
              } else if (cp.p1 && cp.p2) {
                if (cp.p2.idx < startIndex || cp.p1.idx > endIndex) return;
                const x1 = chartW - (endIndex - cp.p1.idx + 0.5) * step;
                const x2 = chartW - (endIndex - cp.p2.idx + 0.5) * step;
                const y1 = this.priceToY(cp.p1.price);
                const y2 = this.priceToY(cp.p2.price);
                ctx.strokeStyle = strokeCol;
                ctx.lineWidth = 1.4;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                if (cp.head) {
                  const xh = chartW - (endIndex - cp.head.idx + 0.5) * step;
                  ctx.lineTo(xh, this.priceToY(cp.head.price));
                }
                ctx.lineTo(x2, y2);
                ctx.stroke();
                if (cp.neckline) {
                  const yN = this.priceToY(cp.neckline);
                  ctx.strokeStyle = '#f59e0b';
                  ctx.beginPath();
                  ctx.moveTo(x1, yN);
                  ctx.lineTo(x2 + step * 4, yN);
                  ctx.stroke();
                }
                ctx.setLineDash([]);
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2 + (cp.dir === 'bull' ? 14 : -14);
                const txt = '📐 ' + cp.label;
                ctx.font = 'bold 9px sans-serif';
                const tw = ctx.measureText(txt).width + 10;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(midX - tw / 2, midY - 8, tw, 16);
                ctx.strokeStyle = strokeCol;
                ctx.strokeRect(midX - tw / 2, midY - 8, tw, 16);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(txt, midX, midY);
              }
            });
          }

          // Candlestick Formations (skip overlapping badges so candles & drawings remain legible)
          const placedPatternBoxes = [];
          pats.forEach(p => {
            if (p.idx < startIndex || p.idx > endIndex) return;
            const x = chartW - (endIndex - p.idx + 0.5) * step;
            const c = candles[p.idx];
            const y = p.dir === 'bull' ? (this.priceToY(c[3]) + 14) : (this.priceToY(c[2]) - 14);
            const bg = p.dir === 'bull' ? '#065f46' : (p.dir === 'bear' ? '#881337' : '#1e293b');
            const border = p.dir === 'bull' ? '#10b981' : (p.dir === 'bear' ? '#f43f5e' : '#94a3b8');
            const txt = p.icon + ' ' + p.name;
            ctx.font = 'bold 9px sans-serif';
            const pw = ctx.measureText(txt).width + 8;
            const left = x - pw / 2;
            const right = x + pw / 2;
            const overlaps = placedPatternBoxes.some(b =>
              !(right + 4 < b.left || left - 4 > b.right) && Math.abs(y - b.y) < 15
            );
            if (overlaps) return;
            placedPatternBoxes.push({ left, right, y });
            ctx.fillStyle = bg;
            ctx.fillRect(left, y - 7, pw, 14);
            ctx.strokeStyle = border;
            ctx.lineWidth = 1;
            ctx.strokeRect(left, y - 7, pw, 14);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(txt, x, y);
          });
          ctx.restore();
        }

        // Volume Profile Visible Range (VPVR) & POC + 70% Value Area (VAH/VAL)
        if (this.indicators.vpvr && typeof calcVolumeProfile === 'function') {
          const vp = calcVolumeProfile(candles, startIndex, endIndex, 26);
          if (vp && vp.maxBinVol > 0) {
            ctx.save();
            const maxBarW = Math.min(180, chartW * 0.22);

            // Shade 70% Value Area Zone behind bars
            if (Number.isFinite(vp.vah) && Number.isFinite(vp.val)) {
              const yVahBand = this.priceToY(vp.vah);
              const yValBand = this.priceToY(vp.val);
              const vaTop = Math.min(yVahBand, yValBand);
              const vaH = Math.abs(yValBand - yVahBand);
              if (vaH > 2) {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
                ctx.fillRect(chartW - maxBarW - 12, vaTop, maxBarW + 12, vaH);
              }
            }

            vp.bins.forEach((bin, idx) => {
              const yTop = this.priceToY(bin.priceHigh);
              const yBot = this.priceToY(bin.priceLow);
              const barH = Math.max(1.5, Math.abs(yBot - yTop) - 0.5);
              const y = Math.min(yTop, yBot);
              const totalRatio = bin.totalVol / vp.maxBinVol;
              const barW = totalRatio * maxBarW;
              const buyRatio = bin.totalVol > 0 ? (bin.buyVol / bin.totalVol) : 0.5;
              const buyW = barW * buyRatio;
              const sellW = barW - buyW;
              const inVa = (typeof vp.vaLowIdx === 'number' && typeof vp.vaHighIdx === 'number')
                ? (idx >= vp.vaLowIdx && idx <= vp.vaHighIdx)
                : true;
              const alpha = inVa ? 0.46 : 0.22;

              ctx.fillStyle = `rgba(34, 197, 94, ${alpha})`;
              ctx.fillRect(chartW - barW, y, buyW, barH);
              ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
              ctx.fillRect(chartW - barW + buyW, y, sellW, barH);
            });

            // Helper to draw horizontal level + label pill
            const drawVpLevel = (priceVal, color, label, dashed = false) => {
              if (!Number.isFinite(priceVal)) return;
              const yLvl = Math.round(this.priceToY(priceVal));
              if (yLvl < 4 || yLvl > chartH - 4) return;
              ctx.save();
              ctx.strokeStyle = color;
              ctx.lineWidth = dashed ? 1.2 : 1.8;
              if (dashed) ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(chartW - maxBarW - 12, yLvl);
              ctx.lineTo(chartW, yLvl);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = color;
              ctx.fillRect(chartW - 34, yLvl - 7, 34, 14);
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 9px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, chartW - 17, yLvl);
              ctx.restore();
            };

            drawVpLevel(vp.vah, '#0ea5e9', 'VAH', true);
            drawVpLevel(vp.val, '#f59e0b', 'VAL', true);
            drawVpLevel(vp.poc, '#ef4444', 'POC', false);
            ctx.restore();
          }
        }

        // On-Chart Options OI Volume Profile (Call OI vs Put OI + Max Pain)
        if (this.indicators.optProfile && candles.length > 0) {
          if (typeof window.ensureOnChartOptionsChain === 'function') window.ensureOnChartOptionsChain(this);
          const oc = this._onChartOptionsData;
          if (oc && Array.isArray(oc.rows) && oc.rows.length > 0) {
            ctx.save();
            const maxOI = Math.max(10, ...oc.rows.map(r => Math.max(r.callOI || 0, r.putOI || 0)));
            const maxBarW = Math.min(115, chartW * 0.16);
            const barH = Math.max(5, Math.min(12, Math.floor(chartH / (oc.rows.length * 2.2))));
            oc.rows.forEach(r => {
              const sy = this.priceToY(r.strike);
              if (sy < -10 || sy > chartH + 10) return;
              const cw = ((r.callOI || 0) / maxOI) * maxBarW;
              const pw = ((r.putOI || 0) / maxOI) * maxBarW;
              if (cw > 0) {
                ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
                ctx.fillRect(chartW - cw, sy - barH / 2, cw, Math.max(2, barH * 0.48));
              }
              if (pw > 0) {
                ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
                ctx.fillRect(chartW - pw, sy + 1, pw, Math.max(2, barH * 0.48));
              }
            });
            if (Number.isFinite(oc.maxPain)) {
              const mpy = Math.round(this.priceToY(oc.maxPain));
              if (mpy >= 0 && mpy <= chartH) {
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = '#a855f7';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(chartW - maxBarW - 24, mpy);
                ctx.lineTo(chartW, mpy);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = '#7e22ce';
                ctx.fillRect(chartW - maxBarW - 62, mpy - 7, 58, 14);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 8.5px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('MAX PAIN', chartW - maxBarW - 33, mpy);
              }
            }
            ctx.restore();
          }
        }

        // On-Chart Expected Move (±1σ Forward Target Cone & Levels)
        if (this.indicators.expectedMove && candles.length >= 10) {
          const spotPx = candles[candles.length - 1][4];
          const winStart = Math.max(1, candles.length - 25);
          const rets = [];
          for (let ri = winStart; ri < candles.length; ri++) {
            if (candles[ri - 1][4] > 0 && candles[ri][4] > 0) {
              rets.push(Math.log(candles[ri][4] / candles[ri - 1][4]));
            }
          }
          let barSigma = 0.012;
          if (rets.length >= 5) {
            const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
            const variance = rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) / rets.length;
            barSigma = Math.max(0.002, Math.sqrt(variance));
          }
          const tfMins = Math.max(0.016, Number(this.timeframe) || 15);
          const horizonBars = 12;
          const expDelta = spotPx * barSigma * Math.sqrt(horizonBars);
          const up1 = spotPx + expDelta;
          const dn1 = spotPx - expDelta;
          const lastX = chartW - (endIndex - (candles.length - 1) + 0.5) * step;
          const rightEdgeX = Math.max(lastX + 20, Math.min(canvasChartW - 4, lastX + horizonBars * step));
          const ySpot = this.priceToY(spotPx);
          const yUp = this.priceToY(up1);
          const yDn = this.priceToY(dn1);
          ctx.save();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
          ctx.beginPath();
          ctx.moveTo(lastX, ySpot);
          ctx.lineTo(rightEdgeX, yUp);
          ctx.lineTo(rightEdgeX, yDn);
          ctx.closePath();
          ctx.fill();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(lastX, ySpot); ctx.lineTo(rightEdgeX, yUp); ctx.stroke();
          ctx.strokeStyle = '#f43f5e';
          ctx.beginPath(); ctx.moveTo(lastX, ySpot); ctx.lineTo(rightEdgeX, yDn); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = 'bold 9px monospace';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'right';
          ctx.fillStyle = '#34d399';
          ctx.fillText(`+1σ ${formatPrice(up1, this.symbol)}`, rightEdgeX - 2, yUp - 7);
          ctx.fillStyle = '#fb7185';
          ctx.fillText(`-1σ ${formatPrice(dn1, this.symbol)}`, rightEdgeX - 2, yDn + 8);
          ctx.restore();
        }

        // Multi-Timeframe Trend Ribbon (MTF)
        if (this.indicators.mtf && typeof calcMTFConfluence === 'function') {
          const mtf = calcMTFConfluence(candles, this.symbol);
          if (mtf && mtf.list) {
            ctx.save();
            const rx = 10, ry = 36;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Overall confluence badge
            const confBg = mtf.bullCount >= 4 ? '#065f46' : (mtf.bullCount <= 2 ? '#881337' : '#1e293b');
            const confBorder = mtf.bullCount >= 4 ? '#10b981' : (mtf.bullCount <= 2 ? '#f43f5e' : '#64748b');
            const confTxt = '⚡ ' + mtf.bullCount + '/6 ' + mtf.text;
            const confW = ctx.measureText(confTxt).width + 12;

            ctx.fillStyle = confBg;
            ctx.fillRect(rx, ry, confW, 18);
            ctx.strokeStyle = confBorder;
            ctx.lineWidth = 1;
            ctx.strokeRect(rx, ry, confW, 18);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(confTxt, rx + confW / 2, ry + 9);

            // 6 timeframes
            let curX = rx + confW + 6;
            mtf.list.forEach(item => {
              const pillW = 34;
              ctx.fillStyle = item.bull ? 'rgba(34, 197, 94, 0.18)' : 'rgba(239, 68, 68, 0.18)';
              ctx.fillRect(curX, ry, pillW, 18);
              ctx.strokeStyle = item.bull ? '#10b981' : '#f43f5e';
              ctx.strokeRect(curX, ry, pillW, 18);
              ctx.fillStyle = item.bull ? '#34d399' : '#f87171';
              ctx.fillText(item.tf + (item.bull ? ' ▲' : ' ▼'), curX + pillW / 2, ry + 9);
              curX += pillW + 4;
            });
            ctx.restore();
          }
        }

        // Orderflow: Time Price Opportunity (TPO / Market Profile)
        if (this.indicators.tpo && typeof renderTPOProfile === 'function') {
          renderTPOProfile(this, ctx, candles, startIndex, endIndex, chartW, chartH);
        }
        // Orderflow: Volume Footprint (Bid/Ask Clusters inside Candles)
        if (this.indicators.footprint && typeof renderVolumeFootprint === 'function') {
          renderVolumeFootprint(this, ctx, candles, startIndex, endIndex, chartW, chartH, step);
        }
        // Auto Fib Retracement
        if (this.indicators.autoFib && typeof renderAutoFib === 'function') {
          renderAutoFib(this, ctx, candles, startIndex, endIndex, chartW, chartH);
        }
        // Ichimoku Cloud / Donchian / Keltner / Parabolic SAR / Vol SMA
        if (this.indicators.ichimoku && typeof calcIchimoku === 'function') {
          const ich = calcIchimoku(candles);
          ctx.save();
          for (let i = Math.max(startIndex + 1, 1); i <= endIndex; i++) {
            const a0 = ich.spanA[i - 1], a1 = ich.spanA[i], b0 = ich.spanB[i - 1], b1 = ich.spanB[i];
            if (a0 === null || a1 === null || b0 === null || b1 === null) continue;
            const x0 = chartW - (endIndex - (i - 1) + 0.5) * step;
            const x1 = chartW - (endIndex - i + 0.5) * step;
            ctx.beginPath();
            ctx.moveTo(x0, this.priceToY(a0));
            ctx.lineTo(x1, this.priceToY(a1));
            ctx.lineTo(x1, this.priceToY(b1));
            ctx.lineTo(x0, this.priceToY(b0));
            ctx.closePath();
            ctx.fillStyle = a1 >= b1 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
            ctx.fill();
          }
          ctx.restore();
          this.drawSeries(ich.tenkan, startIndex, endIndex, chartW, step, '#38bdf8', 1.3);
          this.drawSeries(ich.kijun, startIndex, endIndex, chartW, step, '#f43f5e', 1.3);
          this.drawSeries(ich.spanA, startIndex, endIndex, chartW, step, 'rgba(16,185,129,0.65)', 1);
          this.drawSeries(ich.spanB, startIndex, endIndex, chartW, step, 'rgba(239,68,68,0.65)', 1);
        }
        if (this.indicators.donchian && typeof calcDonchian === 'function') {
          const dc = calcDonchian(candles, 20);
          this.drawSeries(dc.upper, startIndex, endIndex, chartW, step, '#0ea5e9', 1.2);
          this.drawSeries(dc.mid, startIndex, endIndex, chartW, step, 'rgba(148,163,184,0.6)', 1);
          this.drawSeries(dc.lower, startIndex, endIndex, chartW, step, '#0ea5e9', 1.2);
        }
        if (this.indicators.keltner && typeof calcKeltner === 'function') {
          const kc = calcKeltner(candles, 20, 10, 1.8);
          this.drawSeries(kc.upper, startIndex, endIndex, chartW, step, '#a855f7', 1.2);
          this.drawSeries(kc.mid, startIndex, endIndex, chartW, step, 'rgba(168,85,247,0.55)', 1);
          this.drawSeries(kc.lower, startIndex, endIndex, chartW, step, '#a855f7', 1.2);
        }
        if (this.indicators.psar && typeof calcPSAR === 'function') {
          const sar = calcPSAR(candles, 0.02, 0.2);
          ctx.save();
          for (let i = startIndex; i <= endIndex; i++) {
            const v = sar[i];
            if (v === null || v === undefined) continue;
            const x = chartW - (endIndex - i + 0.5) * step;
            const y = this.priceToY(v);
            ctx.fillStyle = v < candles[i][4] ? '#22c55e' : '#ef4444';
            ctx.beginPath();
            ctx.arc(x, y, Math.max(1.5, Math.min(3.5, step * 0.16)), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Pine / Custom Formula Plots, Fills, Boxes, Lines, Polylines, Tables, Shapes, Labels & Signals
        if (this.customPlot && (this.customPlot.plots || this.customPlot.hlines || this.customPlot.boxes || this.customPlot.lines || this.customPlot.labels || this.customPlot.tables || this.customPlot.polylines || this.customPlot.plotcandles)) {
          ctx.save();
          const barToX = (bIdx) => chartW - (endIndex - bIdx + 0.5) * step;
          const timeToX = (ts) => {
            let best = 0;
            for (let k = 0; k < candles.length; k++) {
              if (candles[k][0] <= ts) best = k; else break;
            }
            return barToX(best);
          };
          const coordToX = (val, xloc) => (xloc === 'bar_time' ? timeToX(val) : barToX(val));
          const isMainOverlay = this.customPlot.overlay !== false;

          // 1. bgcolor() vertical shading (on main chart when overlay=true)
          if (isMainOverlay && Array.isArray(this.customPlot.bgcolors)) {
            for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, this.customPlot.bgcolors.length - 1); i++) {
              const bg = this.customPlot.bgcolors[i];
              if (!bg) continue;
              const x = barToX(i) - step / 2;
              ctx.fillStyle = bg;
              ctx.fillRect(x, 0, step, chartH);
            }
          }

          // 2. fill() between plots or hlines (overlay only; sub-pane handles overlay=false)
          if (isMainOverlay) {
            (this.customPlot.fills || []).forEach(fl => {
              if (fl.plot1Idx !== null && fl.plot2Idx !== null) {
                const p1 = (this.customPlot.plots || [])[fl.plot1Idx];
                const p2 = (this.customPlot.plots || [])[fl.plot2Idx];
                if (!p1 || !p2) return;
                const pts1 = [], pts2 = [];
                for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, p1.series.length - 1, p2.series.length - 1); i++) {
                  const v1 = p1.series[i], v2 = p2.series[i];
                  if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
                  const x = barToX(i);
                  pts1.push([x, this.priceToY(v1)]);
                  pts2.push([x, this.priceToY(v2)]);
                }
                if (pts1.length >= 2) {
                  ctx.fillStyle = fl.color || 'rgba(56, 189, 248, 0.14)';
                  ctx.beginPath();
                  ctx.moveTo(pts1[0][0], pts1[0][1]);
                  for (let k = 1; k < pts1.length; k++) ctx.lineTo(pts1[k][0], pts1[k][1]);
                  for (let k = pts2.length - 1; k >= 0; k--) ctx.lineTo(pts2[k][0], pts2[k][1]);
                  ctx.closePath();
                  ctx.fill();
                }
              } else if (Number.isFinite(fl.hline1Price) && Number.isFinite(fl.hline2Price)) {
                const y1 = this.priceToY(fl.hline1Price), y2 = this.priceToY(fl.hline2Price);
                ctx.fillStyle = fl.color || 'rgba(56, 189, 248, 0.12)';
                ctx.fillRect(0, Math.min(y1, y2), chartW, Math.abs(y2 - y1));
              }
            });
          }

          // 2b. linefill.new() between two line.new() objects
          (this.customPlot.linefills || []).forEach(lf => {
            const l1 = lf.line1, l2 = lf.line2;
            if (!l1 || !l2 || l1.deleted || l2.deleted) return;
            if (!Number.isFinite(l1.y1) || !Number.isFinite(l1.y2) || !Number.isFinite(l2.y1) || !Number.isFinite(l2.y2)) return;
            ctx.fillStyle = lf.color || 'rgba(56, 189, 248, 0.15)';
            ctx.beginPath();
            ctx.moveTo(coordToX(l1.x1, l1.xloc), this.priceToY(l1.y1));
            ctx.lineTo(coordToX(l1.x2, l1.xloc), this.priceToY(l1.y2));
            ctx.lineTo(coordToX(l2.x2, l2.xloc), this.priceToY(l2.y2));
            ctx.lineTo(coordToX(l2.x1, l2.xloc), this.priceToY(l2.y1));
            ctx.closePath();
            ctx.fill();
          });

          // 3. box.new() rectangles
          (this.customPlot.boxes || []).forEach(bx => {
            if (!Number.isFinite(bx.top) || !Number.isFinite(bx.bottom)) return;
            let x1 = coordToX(bx.left, bx.xloc);
            let x2 = coordToX(bx.right, bx.xloc);
            if (bx.extend === 'right' || bx.extend === 'both') x2 = chartW;
            if (bx.extend === 'left' || bx.extend === 'both') x1 = 0;
            const y1 = this.priceToY(bx.top);
            const y2 = this.priceToY(bx.bottom);
            const rx = Math.min(x1, x2), ry = Math.min(y1, y2);
            const rw = Math.max(2, Math.abs(x2 - x1)), rh = Math.max(2, Math.abs(y2 - y1));
            if (bx.bgcolor) { ctx.fillStyle = bx.bgcolor; ctx.fillRect(rx, ry, rw, rh); }
            if (bx.border_width > 0) {
              ctx.strokeStyle = bx.border_color || '#38bdf8';
              ctx.lineWidth = bx.border_width;
              ctx.strokeRect(rx, ry, rw, rh);
            }
            if (bx.text) {
              ctx.fillStyle = bx.text_color || '#f8fafc';
              ctx.font = '10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(bx.text, rx + rw / 2, ry + rh / 2 + 3);
            }
          });

          // 4. line.new() drawings
          (this.customPlot.lines || []).forEach(ln => {
            if (!Number.isFinite(ln.y1) || !Number.isFinite(ln.y2)) return;
            let x1 = coordToX(ln.x1, ln.xloc), y1 = this.priceToY(ln.y1);
            let x2 = coordToX(ln.x2, ln.xloc), y2 = this.priceToY(ln.y2);
            if ((ln.extend === 'right' || ln.extend === 'both') && x2 !== x1) {
              const slope = (y2 - y1) / (x2 - x1);
              y2 = y1 + slope * (chartW - x1);
              x2 = chartW;
            }
            if ((ln.extend === 'left' || ln.extend === 'both') && x2 !== x1) {
              const slope = (y2 - y1) / (x2 - x1);
              y1 = y2 + slope * (0 - x2);
              x1 = 0;
            }
            ctx.strokeStyle = ln.color || '#38bdf8';
            ctx.lineWidth = ln.width || 1.5;
            if (ln.style === 'dashed') ctx.setLineDash([5, 4]);
            else if (ln.style === 'dotted') ctx.setLineDash([2, 3]);
            else ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.setLineDash([]);
          });

          // 4b. polyline.new() drawings
          (this.customPlot.polylines || []).forEach(pl => {
            if (!Array.isArray(pl.points) || pl.points.length < 2) return;
            const coords = pl.points.map(pt => {
              const x = pt.time !== null && pt.time !== undefined ? timeToX(pt.time) : barToX(pt.index ?? 0);
              return [x, this.priceToY(pt.price)];
            }).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
            if (coords.length < 2) return;
            ctx.beginPath();
            ctx.moveTo(coords[0][0], coords[0][1]);
            for (let k = 1; k < coords.length; k++) ctx.lineTo(coords[k][0], coords[k][1]);
            if (pl.closed) ctx.closePath();
            if (pl.fill_color && pl.closed) { ctx.fillStyle = pl.fill_color; ctx.fill(); }
            ctx.strokeStyle = pl.line_color || '#38bdf8';
            ctx.lineWidth = pl.line_width || 1.5;
            ctx.stroke();
          });

          // 5. plot() & plotcandle() & hline() (only on main chart when overlay !== false)
          if (isMainOverlay) {
            (this.customPlot.plotcandles || []).forEach(pc => {
              const bw = Math.max(1, Math.round(this.candleWidth * 0.8));
              for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, pc.bars.length - 1); i++) {
                const b = pc.bars[i];
                if (!b) continue;
                const [o, h, l, c, col, wCol] = b;
                const cx = barToX(i);
                ctx.strokeStyle = wCol || col || '#38bdf8';
                ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(cx, this.priceToY(h)); ctx.lineTo(cx, this.priceToY(l)); ctx.stroke();
                const oy = this.priceToY(o), cy = this.priceToY(c);
                ctx.fillStyle = col || '#38bdf8';
                ctx.fillRect(cx - bw / 2, Math.min(oy, cy), bw, Math.max(1, Math.abs(cy - oy)));
              }
            });

            (this.customPlot.plots || []).forEach(plt => {
              if (!plt.series || plt.series.length === 0) return;
              const style = plt.style || 'line';
              const lo = Math.max(0, startIndex);
              const hi = Math.min(endIndex, plt.series.length - 1);
              if (style === 'circles' || style === 'cross') {
                for (let i = lo; i <= hi; i++) {
                  const val = plt.series[i];
                  if (!Number.isFinite(val)) continue;
                  const x = barToX(i), y = this.priceToY(val);
                  const col = (plt.colors && plt.colors[i]) || plt.color || '#38bdf8';
                  ctx.fillStyle = col;
                  ctx.strokeStyle = col;
                  if (style === 'circles') {
                    ctx.beginPath();
                    ctx.arc(x, y, Math.max(2, (plt.lineWidth || 1.6) + 0.5), 0, Math.PI * 2);
                    ctx.fill();
                  } else {
                    ctx.lineWidth = plt.lineWidth || 1.5;
                    ctx.beginPath();
                    ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3);
                    ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3);
                    ctx.stroke();
                  }
                }
                return;
              }
              ctx.lineWidth = plt.lineWidth || 1.6;
              let prevX = null, prevY = null;
              for (let i = lo; i <= hi; i++) {
                const val = plt.series[i];
                if (!Number.isFinite(val)) { prevX = null; prevY = null; continue; }
                const x = barToX(i), y = this.priceToY(val);
                const col = (plt.colors && plt.colors[i]) || plt.color || '#38bdf8';
                if (prevX !== null) {
                  ctx.strokeStyle = col;
                  ctx.beginPath();
                  ctx.moveTo(prevX, prevY);
                  if (style === 'stepline' || style === 'steplinebr') ctx.lineTo(x, prevY);
                  ctx.lineTo(x, y);
                  ctx.stroke();
                }
                prevX = x; prevY = y;
              }
            });

            (this.customPlot.hlines || []).forEach(hl => {
              const hy = this.priceToY(hl.price);
              if (hy < 0 || hy > chartH) return;
              if (hl.linestyle === 'dotted') ctx.setLineDash([2, 3]);
              else if (hl.linestyle === 'solid') ctx.setLineDash([]);
              else ctx.setLineDash([4, 4]);
              ctx.strokeStyle = hl.color || '#94a3b8';
              ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(chartW, hy); ctx.stroke();
              ctx.setLineDash([]);
            });

            (this.customPlot.shapes || []).forEach(sh => {
              if (sh.barIndex < startIndex || sh.barIndex > endIndex || !candles[sh.barIndex]) return;
              const x = barToX(sh.barIndex);
              const isBelow = sh.location === 'belowbar' || sh.location === 'bottom';
              const y = isBelow
                ? Math.min(chartH - 12, this.priceToY(candles[sh.barIndex][3]) + 15)
                : Math.max(12, this.priceToY(candles[sh.barIndex][2]) - 13);
              ctx.fillStyle = sh.color || '#38bdf8';
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              const glyph = sh.char || (sh.shape.includes('up') ? '▲' : sh.shape.includes('down') ? '▼' : sh.shape === 'circle' ? '●' : sh.shape === 'diamond' ? '◆' : '✦');
              ctx.fillText(glyph, x, y);
              if (sh.text) {
                ctx.fillStyle = sh.textcolor || sh.color || '#f8fafc';
                ctx.font = '10px sans-serif';
                ctx.fillText(sh.text, x, isBelow ? y + 11 : y - 10);
              }
            });
          }

          // 8. label.new() tags
          (this.customPlot.labels || []).forEach(lb => {
            if (!Number.isFinite(lb.y) && lb.yloc === 'price') return;
            const bIdx = Math.max(0, Math.min(candles.length - 1, Math.round(lb.x)));
            if (bIdx < startIndex || bIdx > endIndex) return;
            const x = coordToX(lb.x, lb.xloc);
            let y = this.priceToY(lb.y);
            if (lb.yloc === 'abovebar' && candles[bIdx]) y = this.priceToY(candles[bIdx][2]) - 14;
            if (lb.yloc === 'belowbar' && candles[bIdx]) y = this.priceToY(candles[bIdx][3]) + 18;
            ctx.font = '10px sans-serif';
            const tw = Math.max(16, ctx.measureText(lb.text || '').width + 10);
            ctx.fillStyle = lb.color || '#3b82f6';
            ctx.fillRect(x - tw / 2, y - 11, tw, 16);
            ctx.fillStyle = lb.textcolor || '#f8fafc';
            ctx.textAlign = 'center';
            ctx.fillText(lb.text || '', x, y + 1);
          });

          // 8b. table.new() HUD overlays
          (this.customPlot.tables || []).forEach(tb => {
            if (!tb.cells || tb.rows <= 0 || tb.columns <= 0) return;
            ctx.font = '11px monospace';
            const colWidths = new Array(tb.columns).fill(28);
            const rowHeights = new Array(tb.rows).fill(20);
            for (let r = 0; r < tb.rows; r++) {
              for (let c = 0; c < tb.columns; c++) {
                const cell = tb.cells[r][c];
                if (cell && cell.text) {
                  colWidths[c] = Math.max(colWidths[c], Math.ceil(ctx.measureText(cell.text).width) + 14);
                }
              }
            }
            const totalW = colWidths.reduce((a, b) => a + b, 0);
            const totalH = rowHeights.reduce((a, b) => a + b, 0);
            const pos = tb.position || 'top_right';
            let tx = chartW - totalW - 14;
            let ty = 14;
            if (pos.includes('left')) tx = 14;
            else if (pos.includes('center')) tx = Math.max(10, Math.round((chartW - totalW) / 2));
            if (pos.includes('bottom')) ty = Math.max(10, chartH - totalH - 14);
            else if (pos.includes('middle')) ty = Math.max(10, Math.round((chartH - totalH) / 2));

            ctx.fillStyle = tb.bgcolor || 'rgba(15, 23, 42, 0.88)';
            ctx.fillRect(tx, ty, totalW, totalH);
            let curY = ty;
            for (let r = 0; r < tb.rows; r++) {
              let curX = tx;
              for (let c = 0; c < tb.columns; c++) {
                const cw = colWidths[c], rh = rowHeights[r];
                const cell = tb.cells[r][c];
                if (cell && cell.bgcolor) {
                  ctx.fillStyle = cell.bgcolor;
                  ctx.fillRect(curX, curY, cw, rh);
                }
                if (tb.border_width > 0) {
                  ctx.strokeStyle = tb.border_color || '#1e293b';
                  ctx.lineWidth = tb.border_width;
                  ctx.strokeRect(curX, curY, cw, rh);
                }
                if (cell && cell.text) {
                  ctx.fillStyle = cell.text_color || '#f8fafc';
                  ctx.textAlign = 'center';
                  ctx.fillText(cell.text, curX + cw / 2, curY + rh / 2 + 4);
                }
                curX += cw;
              }
              curY += rowHeights[r];
            }
            if (tb.frame_width > 0) {
              ctx.strokeStyle = tb.frame_color || '#334155';
              ctx.lineWidth = tb.frame_width;
              ctx.strokeRect(tx, ty, totalW, totalH);
            }
          });

          // 9. Strategy buy/sell markers
          const drawSigMarkers = (arr, isBuy) => {
            if (!Array.isArray(arr)) return;
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, arr.length - 1); i++) {
              if (!arr[i] || !candles[i]) continue;
              const x = barToX(i);
              const y = isBuy ? Math.min(chartH - 12, this.priceToY(candles[i][3]) + 14) : Math.max(12, this.priceToY(candles[i][2]) - 12);
              ctx.fillStyle = isBuy ? '#10b981' : '#f43f5e';
              ctx.fillText(isBuy ? '▲' : '▼', x, y);
            }
          };
          drawSigMarkers(this.customPlot.buySignals, true);
          drawSigMarkers(this.customPlot.sellSignals, false);
          ctx.restore();
        }

        if (this.indicators.pivots && typeof calcPivots === 'function') {
          const pv = calcPivots(candles, this.timeframe);
          if (pv) {
            const levels = [
              { lbl: 'R2', val: pv.r2, color: 'rgba(239, 68, 68, 0.7)' },
              { lbl: 'R1', val: pv.r1, color: 'rgba(248, 113, 113, 0.65)' },
              { lbl: 'PP', val: pv.pp, color: 'rgba(251, 191, 36, 0.8)' },
              { lbl: 'S1', val: pv.s1, color: 'rgba(52, 211, 153, 0.65)' },
              { lbl: 'S2', val: pv.s2, color: 'rgba(16, 185, 129, 0.7)' }
            ];
            ctx.font = 'bold 10px monospace';
            levels.forEach(lv => {
              const py = Math.round(this.priceToY(lv.val));
              if (py >= 4 && py <= chartH - 4) {
                ctx.setLineDash([5, 4]);
                ctx.strokeStyle = lv.color;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(0, py);
                ctx.lineTo(chartW, py);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = lv.color;
                ctx.textAlign = 'right';
                ctx.fillText(`${lv.lbl} ${formatPrice(lv.val, this.symbol)}`, chartW - 8, py - 3);
              }
            });
          }
        }
        if (this.indicators.sma20) this.drawSeries(calcSMA(candles, cfg.sma1 || 20), startIndex, endIndex, chartW, step, cfg.sma1Color || '#f59e0b', 1.5);
        if (this.indicators.sma50) this.drawSeries(calcSMA(candles, cfg.sma2 || 50), startIndex, endIndex, chartW, step, cfg.sma2Color || '#3b82f6', 1.5);
        if (this.indicators.ema9) this.drawSeries(calcEMA(candles, cfg.ema1 || 9), startIndex, endIndex, chartW, step, cfg.ema1Color || '#a855f7', 1.5);
        if (this.indicators.ema21) this.drawSeries(calcEMA(candles, cfg.ema2 || 21), startIndex, endIndex, chartW, step, cfg.ema2Color || '#06b6d4', 1.5);
        if (this.indicators.ema200) this.drawSeries(calcEMA(candles, cfg.ema3 || 200), startIndex, endIndex, chartW, step, cfg.ema3Color || '#e11d48', 1.8);
        if (typeof window.renderProOverlayIndicators === 'function') {
          window.renderProOverlayIndicators(this, ctx, candles, startIndex, endIndex, chartW, chartH, step);
        }

        ctx.restore(); // End main price clip

        // Last Price Pill
        if (lastCandle) {
          const lp = lastCandle[4];
          const ly = Math.round(this.priceToY(lp));
          const isUp = lp >= lastCandle[1];
          const pillColor = isUp ? '#089981' : '#f23645';

          if (ly >= 0 && ly <= chartH) {
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = pillColor;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, ly);
            ctx.lineTo(canvasChartW, ly);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = pillColor;
            ctx.fillRect(canvasChartW, ly - 10, this.priceScaleWidth, 20);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(this.formatScaleValue(lp), canvasChartW + 5, ly + 4);
          }
        }

        // Feature #3: Draw Multi-Symbol Compare Overlays
        if (typeof renderChartCompareOverlays === 'function') {
          renderChartCompareOverlays(this, ctx, candles, startIndex, endIndex, chartW, chartH, step);
        }
        if (typeof renderBacktestSignalsOnChart === 'function') {
          renderBacktestSignalsOnChart(this, ctx, candles, startIndex, endIndex, chartW, chartH, step);
        }

        // Stacked Sub-Panes (RSI / MACD / StochRSI / ATR)
        if (this.subPanes.length > 0) {
          this.renderSubPanes(ctx, candles, startIndex, endIndex, chartW, step, w);
        }
        if (this._baseCanvas) {
          if (!econHover && !subUiHover) {
            this._baseKey = baseKey;
            this._mainDrawnBaseKey = baseKey;
            this._mainDrawnDims = mainDimSig;
          } else {
            this._mainDrawnBaseKey = null;
          }
          this.ctx = mainCtx;
          ctx = mainCtx;
          ctx.drawImage(this._baseCanvas, 0, 0, w, h);
        }
        } // end !usedCachedBase

        // Dedicated Transparent Top Overlay Canvas for Crosshair, Drawings & Order Lines
        if (this.overlayCanvas && this.overlayCtx) {
          const reqOvW = Math.max(1, Math.round(w * dpr));
          const reqOvH = Math.max(1, Math.round(h * dpr));
          if (this.overlayCanvas.width !== reqOvW || this.overlayCanvas.height !== reqOvH) {
            this.overlayCanvas.width = reqOvW;
            this.overlayCanvas.height = reqOvH;
          }
          this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          this.overlayCtx.clearRect(0, 0, w, h);
          ctx = this.overlayCtx;
          this.ctx = this.overlayCtx;
        }

        // Crosshair & Legend
        const hasDirectMouse = (this.mouseX >= 0 && this.mouseX < canvasChartW && this.mouseY >= 0 && this.mouseY < h - this.timeScaleHeight && !this.isDraggingPriceAxis && !this.isDraggingTimeAxis);

        if (hasDirectMouse) {
          const inFutureBlank = this.mouseX > chartW && total > 0;
          let hIdx = total - 1;
          let snapX;
          let timeStr;
          let hc = candles[total - 1];

          if (inFutureBlank) {
            const barsAhead = Math.max(0, Math.floor((this.mouseX - chartW) / Math.max(1, step)));
            snapX = Math.max(0.5, Math.min(canvasChartW - 0.5, Math.round(chartW + (barsAhead + 0.5) * step) + 0.5));
            const stepSecs = Math.max(60, Math.round((this.timeframe || 1) * 60));
            const futureTs = candles[total - 1][0] + (barsAhead + 1) * stepSecs;
            timeStr = formatTimestamp(futureTs, this.timeframe, true);
            this.hoverCandle = candles[total - 1];
            this.hoverCandleIndex = total - 1;
          } else {
            if (step >= 1.0) hIdx = Math.floor(endIndex + 1 - (chartW - this.mouseX) / step);
            else hIdx = Math.round(startIndex + (this.mouseX / Math.max(1, chartW)) * (endIndex - startIndex));
            hIdx = Math.max(0, Math.min(total - 1, hIdx));
            hc = candles[hIdx];
            this.hoverCandle = hc;
            this.hoverCandleIndex = hIdx;
            let candleCenterX;
            if (step >= 2.5 && this.chartType !== 'line' && this.chartType !== 'area') {
              const bodyX = Math.round(chartW - (endIndex - hIdx + 1) * step);
              const bodyW = Math.max(1, Math.round(this.candleWidth));
              candleCenterX = Math.floor(bodyX + bodyW / 2) + 0.5;
            } else {
              candleCenterX = Math.round(chartW - (endIndex - hIdx + 0.5) * step) + 0.5;
            }
            snapX = Math.max(0.5, Math.min(canvasChartW - 0.5, candleCenterX));
            timeStr = formatTimestamp(hc[0], this.timeframe, true);
          }

          if (hc) {
            const snapY = Math.round(this.mouseY);
            const inMainY = (snapY >= 0 && snapY <= chartH);

            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(209, 212, 220, 0.4)';
            ctx.lineWidth = 1;

            if (this.indicators.crosshair !== false && app.activeTool !== 'cursor_arrow') {
              ctx.beginPath();
              ctx.moveTo(snapX, 0);
              ctx.lineTo(snapX, h - this.timeScaleHeight);
              if (inMainY) {
                ctx.moveTo(0, snapY);
                ctx.lineTo(canvasChartW, snapY);
              }
              ctx.stroke();
              if (app.activeTool === 'cursor_dot' && inMainY) {
                ctx.setLineDash([]);
                ctx.fillStyle = '#e2e8f0';
                ctx.beginPath();
                ctx.arc(snapX, snapY, 3.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.setLineDash([]);

            if (inMainY) {
              const cursorPrice = this.yToPrice(snapY);
              ctx.fillStyle = '#2962ff';
              ctx.fillRect(canvasChartW, snapY - 10, this.priceScaleWidth, 20);
              ctx.fillStyle = '#fff';
              ctx.font = 'bold 11px monospace';
              ctx.textAlign = 'left';
              ctx.fillText(this.formatScaleValue(cursorPrice), canvasChartW + 5, snapY + 4);
            }

            ctx.font = 'bold 11px monospace';
            const badgeW = Math.max(90, Math.round(ctx.measureText(timeStr).width) + 16);
            const pillX = Math.max(0, Math.min(canvasChartW - badgeW, Math.round(snapX - badgeW / 2)));
            ctx.fillStyle = '#2962ff';
            ctx.fillRect(pillX, h - this.timeScaleHeight, badgeW, 18);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.fillText(timeStr, pillX + badgeW / 2, h - 6);

            this.updateLegend(hc);
          }
        } else if (!hasDirectMouse && app.syncCrosshair && total > 0) {
          const firstTs = candles[0][0];
          const lastTs = candles[total - 1][0];
          const barSec = Math.max(60, (this.timeframe || 15) * 60);

          let isTimeMatch = false;
          let sIdx = -1;
          let sc = null;
          let sx = -1;

          if (this.syncedTs !== null && this.syncedTs !== undefined) {
            if (this.syncedTs >= firstTs && this.syncedTs <= (lastTs + barSec)) {
              sIdx = findIndexByTimestamp(candles, this.syncedTs);
              if (sIdx >= 0 && sIdx < total) {
                sc = candles[sIdx];
                const calcX = Math.round(this.candleIndexToX(sIdx));
                if (calcX >= 0 && calcX <= chartW) {
                  sx = calcX;
                  isTimeMatch = true;
                }
              }
            }
          }

          let isPriceMatch = false;
          let sy = -1;

          if (this.syncedPrice !== null && this.syncedPrice !== undefined && !isNaN(this.syncedPrice)) {
            const isSymMatch = (!this.syncedSymbol || !this.symbol || formatSymbol(this.symbol) === formatSymbol(this.syncedSymbol));
            if (isSymMatch) {
              const calcY = Math.round(this.priceToY(this.syncedPrice));
              if (calcY >= 0 && calcY <= chartH) {
                sy = calcY;
                isPriceMatch = true;
              }
            }
          }

          if (isTimeMatch || isPriceMatch) {
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(209, 212, 220, 0.45)';
            ctx.lineWidth = 1;

            if (isTimeMatch && this.indicators.crosshair !== false) {
              ctx.beginPath();
              ctx.moveTo(sx, 0);
              ctx.lineTo(sx, h - this.timeScaleHeight);
              ctx.stroke();
            }

            if (isPriceMatch && this.indicators.crosshair !== false) {
              ctx.beginPath();
              ctx.moveTo(0, sy);
              ctx.lineTo(canvasChartW, sy);
              ctx.stroke();
            }

            ctx.setLineDash([]);

            if (isTimeMatch) {
              const timeStr = formatTimestamp(sc[0], this.timeframe, true);
              ctx.font = 'bold 11px monospace';
              const badgeW = Math.max(90, Math.round(ctx.measureText(timeStr).width) + 16);
              ctx.fillStyle = '#2962ff';
              ctx.fillRect(Math.round(sx - badgeW / 2), h - this.timeScaleHeight, badgeW, 18);
              ctx.fillStyle = '#fff';
              ctx.textAlign = 'center';
              ctx.fillText(timeStr, sx, h - 6);

              this.hoverCandle = sc;
              this.hoverCandleIndex = Math.round(sIdx);
              this.updateLegend(sc);
            }

            if (isPriceMatch) {
              ctx.fillStyle = '#2962ff';
              ctx.fillRect(canvasChartW, sy - 10, this.priceScaleWidth, 20);
              ctx.fillStyle = '#fff';
              ctx.font = 'bold 11px monospace';
              ctx.textAlign = 'left';
              ctx.fillText(this.formatScaleValue(this.syncedPrice), canvasChartW + 5, sy + 4);
            }
          } else if (lastCandle) {
            this.hoverCandle = null;
            this.hoverCandleIndex = -1;
            this.updateLegend(lastCandle);
          }
        } else if (lastCandle) {
          this.hoverCandle = null;
          this.hoverCandleIndex = -1;
          this.updateLegend(lastCandle);
        }

        // Draw Replay Cut Selection Guide Line
        if (app.replay && app.replay.isSelectingCut && this.hoverCandle && this.hoverCandleIndex >= 0) {
          const cutX = Math.round(chartW - (endIndex - this.hoverCandleIndex + 0.5) * step);
          if (cutX >= 0 && cutX <= chartW) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = '#f23645';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cutX, 0);
            ctx.lineTo(cutX, chartH);
            ctx.stroke();

            ctx.fillStyle = 'rgba(242, 54, 69, 0.14)';
            ctx.fillRect(cutX, 0, canvasChartW - cutX, chartH);

            ctx.setLineDash([]);
            const badgeText = '✂️ Start Replay Here';
            ctx.font = 'bold 11px -apple-system, sans-serif';
            const badgeW = ctx.measureText(badgeText).width + 16;
            ctx.fillStyle = '#f23645';
            ctx.fillRect(cutX - badgeW / 2, 8, badgeW, 22);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(badgeText, cutX, 23);
            ctx.restore();
          }
        }

        // Live Paper & Bar Replay Interactive Order / Position Brackets on Chart Canvas
        if (typeof window.__renderPaperOrdersOnCanvas === 'function') {
          window.__renderPaperOrdersOnCanvas(this, ctx, candles, canvasChartW, chartH);
        }

        // Render Drawings on Canvas (Clipped inside Main Chart Area)
        this._posHandleBoxes = [];
        this._posBodyBoxes = [];
        this._posOrderBtns = [];
        this._drawHandleBoxes = [];
        const canHoverDraw = !app.hideDrawings && !this.tempDrawing && this.mouseX >= 0 && this.mouseX <= canvasChartW && this.mouseY >= 0 && this.mouseY <= chartH && (typeof isCursorTool === 'function' ? isCursorTool(app.activeTool) : app.activeTool === 'cursor');
        this.hoveredDrawing = (canHoverDraw && this.drawings && this.drawings.length > 0 && typeof this.findDrawingAtPoint === 'function')
          ? (this.findDrawingAtPoint(this.mouseX, this.mouseY) || null)
          : null;
        if (!app.hideDrawings && this.drawings && this.drawings.length > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, canvasChartW, chartH);
          ctx.clip();

          const hiddenGroups = (app && app.hiddenDrawingGroups) || {};
          this.drawings.forEach(d => {
            if (d.hidden || (d.group && hiddenGroups[d.group])) return;
            if (typeof window.isDrawingVisibleOnTimeframe === 'function' && !window.isDrawingVisibleOnTimeframe(d, this.timeframe)) return;
            this.drawShape(ctx, d, candles, lastCandle, canvasChartW, chartH, step, false);
            if (d.alertEnabled) {
              const pLvl = d.type === 'hline' ? d.price : (d.end ? d.end.price : (d.point ? d.point.price : null));
              if (Number.isFinite(Number(pLvl))) {
                const ay = Math.round(this.priceToY(Number(pLvl)));
                const ax = d.end ? Math.max(24, Math.min(canvasChartW - 22, this.resolvePointX(d.end, candles))) : canvasChartW - 22;
                ctx.save();
                ctx.fillStyle = '#f59e0b';
                ctx.font = '11px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('🔔', ax, ay - 6);
                ctx.restore();
              }
            }
          });

          const drawBlueHandleRing = (hx, hy, isHot) => {
            ctx.beginPath();
            ctx.arc(hx, hy, isHot ? 6.5 : 5.5, 0, Math.PI * 2);
            ctx.fillStyle = '#06090f';
            ctx.fill();
            ctx.strokeStyle = isHot ? '#38bdf8' : '#2962ff';
            ctx.lineWidth = 2.3;
            ctx.stroke();
          };

          const activeMove = (this.movableDrawing && !app.lockDrawings && this.drawings.includes(this.movableDrawing) && this.movableDrawing.type !== 'long' && this.movableDrawing.type !== 'short')
            ? this.movableDrawing
            : null;

          if (this.hoveredDrawing && this.hoveredDrawing !== activeMove && this.drawings.includes(this.hoveredDrawing) && this.hoveredDrawing.type !== 'long' && this.hoveredDrawing.type !== 'short') {
            const hoverHandles = this.getDrawingHandlePoints(this.hoveredDrawing, candles, canvasChartW, chartH);
            if (!app.lockDrawings) this._drawHandleBoxes.push(...hoverHandles);
            hoverHandles.forEach(h => drawBlueHandleRing(h.x, h.y, Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= 10));
          }

          if (activeMove) {
            const handles = this.getDrawingHandlePoints(activeMove, candles, canvasChartW, chartH);
            this._drawHandleBoxes.push(...handles);
            handles.forEach(h => drawBlueHandleRing(h.x, h.y, Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= 10));
          }

          ctx.restore();

          // Outside clip badges: vline (bottom axis) & hline / crossline (price/time axes)
          this.drawings.forEach(d => {
            if (!d || d.hidden || (d.group && hiddenGroups[d.group])) return;
            if (typeof window.isDrawingVisibleOnTimeframe === 'function' && !window.isDrawingVisibleOnTimeframe(d, this.timeframe)) return;
            if (d.type === 'hline' || (d.type === 'crossline' && d.point)) {
              const pLvl = d.type === 'crossline' ? d.point.price : d.price;
              const ly = Math.round(this.priceToY(pLvl));
              if (ly >= 0 && ly <= chartH) {
                ctx.fillStyle = '#0284c7';
                ctx.fillRect(canvasChartW, ly - 9, this.priceScaleWidth, 18);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'left';
                ctx.fillText(this.formatScaleValue(pLvl), canvasChartW + 5, ly + 4);
              }
            }
            if ((d.type === 'vline' || d.type === 'crossline') && d.point) {
              const vx = this.resolvePointX(d.point, candles);
              if (vx >= 0 && vx <= canvasChartW) {
                ctx.save();
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(vx, chartH);
                ctx.lineTo(vx, h - this.timeScaleHeight);
                ctx.stroke();
                ctx.restore();
                const tStr = formatTimestamp(d.point.ts, this.timeframe, true);
                if (tStr) {
                  ctx.font = 'bold 10px monospace';
                  const bw = Math.max(76, Math.round(ctx.measureText(tStr).width) + 12);
                  ctx.fillStyle = '#9333ea';
                  ctx.fillRect(Math.round(vx - bw / 2), h - this.timeScaleHeight, bw, 17);
                  ctx.fillStyle = '#ffffff';
                  ctx.textAlign = 'center';
                  ctx.fillText(tStr, vx, h - 7);
                }
              }
            }
          });
        }

        // Render Active Price Alerts on Canvas & Price Scale
        if (app.alerts && app.alerts.length > 0 && this.symbol && typeof normalizeAlertSymbol === 'function') {
          const chartSymNorm = normalizeAlertSymbol(this.symbol);
          const matchingAlerts = app.alerts.filter(a => a.active && normalizeAlertSymbol(a.symbol) === chartSymNorm);
          if (matchingAlerts.length > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, canvasChartW, chartH);
            ctx.clip();

            matchingAlerts.forEach(a => {
              const ay = Math.round(this.priceToY(a.price));
              if (ay >= 0 && ay <= chartH) {
                ctx.setLineDash([6, 4]);
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(0, ay);
                ctx.lineTo(canvasChartW, ay);
                ctx.stroke();
                ctx.setLineDash([]);

                const condLabel = a.condition === 'closing' ? 'Close' : (a.condition === 'crossing_up' ? '↑' : (a.condition === 'crossing_down' ? '↓' : '↕'));
                const pillTxt = `Alert ${condLabel} ${formatPrice(a.price, this.symbol)}`;
                ctx.font = 'bold 10px -apple-system, sans-serif';
                const pw = ctx.measureText(pillTxt).width + 12;
                const px = Math.max(8, canvasChartW - pw - 8);
                const py = Math.max(10, ay - 20);
                ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
                ctx.fillRect(px, py, pw, 16);
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
                ctx.lineWidth = 1;
                ctx.strokeRect(px, py, pw, 16);
                ctx.fillStyle = '#fbbf24';
                ctx.textAlign = 'left';
                ctx.fillText(pillTxt, px + 6, py + 11.5);
              }
            });

            ctx.restore();

            matchingAlerts.forEach(a => {
              const ay = Math.round(this.priceToY(a.price));
              if (ay >= 0 && ay <= chartH) {
                ctx.fillStyle = '#d97706';
                ctx.fillRect(canvasChartW, ay - 9, this.priceScaleWidth, 18);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'left';
                ctx.fillText(this.formatScaleValue(a.price), canvasChartW + 5, ay + 4);
              }
            });
          }
        }

        // Live preview of active drawing
        if (this.tempDrawing && this.mouseX >= 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, canvasChartW, chartH);
          ctx.clip();

          const endPt = this.tempDrawing.current || this.getSnapPoint(this.mouseX, this.mouseY, candles);
          if (this.tempDrawing.type === 'brush' || this.tempDrawing.type === 'highlighter') {
            this.drawShape(ctx, { type: this.tempDrawing.type, pts: this.tempDrawing.pts || [] }, candles, lastCandle, chartW, chartH, step, true);
          } else if (Array.isArray(this.tempDrawing.pts)) {
            const pts = [...this.tempDrawing.pts, endPt];
            this.drawShape(ctx, { type: this.tempDrawing.type, pts }, candles, lastCandle, chartW, chartH, step, true);
            const need = this.tempDrawing.need || 99;
            const hint = need < 99 ? `Point ${this.tempDrawing.pts.length}/${need}` : `Points: ${this.tempDrawing.pts.length} (Double-click / Enter)`;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.fillRect(10, 10, ctx.measureText(hint).width + 16, 20);
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 10.5px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(hint, 18, 23);
          } else if (this.tempDrawing.type === 'zoom') {
            this.drawShape(ctx, this.tempDrawing, candles, lastCandle, chartW, chartH, step, true);
          } else if (this.tempDrawing.start) {
            this.drawShape(ctx, { type: this.tempDrawing.type, start: this.tempDrawing.start, end: endPt }, candles, lastCandle, chartW, chartH, step, true);
          }

          ctx.restore();
        }

        // Magnet Snap Highlight Ring
        if (app.magnetMode && app.activeTool !== 'cursor' && hasDirectMouse && this.mouseY <= chartH) {
          const snap = this.getSnapPoint(this.mouseX, this.mouseY, candles);
          if (snap.snapped) {
            const sx = this.candleIndexToX(Math.round(snap.ci));
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sx, snap.mouseY, 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(sx, snap.mouseY, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // OLED Black scale axis borders
        ctx.strokeStyle = '#181b22';
        ctx.beginPath();
        ctx.moveTo(canvasChartW, 0);
        ctx.lineTo(canvasChartW, h);
        ctx.moveTo(0, h - this.timeScaleHeight);
        ctx.lineTo(canvasChartW, h - this.timeScaleHeight);
        ctx.stroke();

        this.updateFloatingNav();
        this.ctx = mainCtx;
      }

      updateMovedPoint(pt, newCi, newPrice, candles) {
        if (!pt) return;
        if (Number.isFinite(newPrice) && newPrice > 0) pt.price = newPrice;
        if (candles && candles.length > 0) {
          const rIdx = Math.round(newCi);
          if (rIdx >= 0 && rIdx < candles.length) {
            pt.ci = rIdx;
            pt.ts = candles[rIdx][0];
          } else {
            pt.ci = newCi;
            pt.ts = this.ciToTimestamp(newCi, candles);
          }
        } else {
          pt.ci = newCi;
          pt.ts = 0;
        }
      }

      getResolvedCi(pt, candles) {
        if (!pt) return 0;
        if (pt.ts && candles && candles.length > 0) {
          const resolved = this.getTsCandleIndex(pt.ts, candles);
          if (Number.isFinite(resolved)) return resolved;
        }
        return (pt.ci !== undefined && pt.ci !== null) ? pt.ci : 0;
      }

      createGenericDragBodyState(d, mx, my, candles) {
        const state = { drawing: d, generic: true, startCi: this.xToCandleIndex(mx), startY: my, points: [] };
        if (d.type === 'hline') {
          state.origY = this.priceToY(d.price);
          return state;
        }
        const pushPt = (pt) => {
          if (!pt) return;
          state.points.push({
            pt,
            origCi: this.getResolvedCi(pt, candles),
            origY: this.priceToY(pt.price)
          });
        };
        if (d.point) pushPt(d.point);
        if (d.start) pushPt(d.start);
        if (d.end) pushPt(d.end);
        if (Array.isArray(d.pts)) d.pts.forEach(pushPt);
        return state;
      }

      getDrawingHandlePoints(d, candles, chartW, chartH) {
        if (!d) return [];
        if (d.type === 'hline') {
          return [{ x: Math.round(chartW * 0.5), y: this.priceToY(d.price), kind: 'hline', drawing: d }];
        }
        if (d.type === 'vline' && d.point) {
          return [{ x: this.resolvePointX(d.point, candles), y: Math.round(chartH * 0.5), kind: 'point', ptRef: d.point, drawing: d }];
        }
        if (d.point) {
          return [{ x: this.resolvePointX(d.point, candles), y: this.priceToY(d.point.price), kind: 'point', ptRef: d.point, drawing: d }];
        }
        if (d.start && d.end) {
          return [
            { x: this.resolvePointX(d.start, candles), y: this.priceToY(d.start.price), kind: 'pt', ptRef: d.start, drawing: d },
            { x: this.resolvePointX(d.end, candles), y: this.priceToY(d.end.price), kind: 'pt', ptRef: d.end, drawing: d }
          ];
        }
        if (Array.isArray(d.pts) && d.pts.length > 0) {
          if (d.type === 'brush' || d.type === 'highlighter') {
            const first = d.pts[0], last = d.pts[d.pts.length - 1];
            const out = [{ x: this.resolvePointX(first, candles), y: this.priceToY(first.price), kind: 'pt', ptRef: first, drawing: d }];
            if (last !== first) out.push({ x: this.resolvePointX(last, candles), y: this.priceToY(last.price), kind: 'pt', ptRef: last, drawing: d });
            return out;
          }
          return d.pts.map(pt => ({ x: this.resolvePointX(pt, candles), y: this.priceToY(pt.price), kind: 'pt', ptRef: pt, drawing: d }));
        }
        return [];
      }

      resolvePointX(pt, candles) {
        if (!pt) return 0;
        let ci = pt.ci;
        if (pt.ts && candles && candles.length > 0) {
          const resolved = this.getTsCandleIndex(pt.ts, candles);
          if (Number.isFinite(resolved)) ci = resolved;
        }
        return (ci !== undefined && ci !== null) ? this.candleIndexToX(ci) : (pt.mouseX || 0);
      }

      normalizePositionDrawing(d) {
        const isLong = d.type === 'long';
        const entry = (d && d.start && Number.isFinite(d.start.price) && d.start.price > 0) ? d.start.price : 100;
        if (!d.start) d.start = { ci: 0, price: entry, ts: 0 };
        if (!d.end) d.end = { ci: (d.start.ci || 0) + 18, price: entry * (isLong ? 1.03 : 0.97), ts: d.start.ts || 0 };
        if (!Number.isFinite(d.end.ci) || Math.abs(d.end.ci - (d.start.ci || 0)) < 3) {
          d.end.ci = (d.start.ci || 0) + 18;
        }
        if (!Number.isFinite(d.tpPrice) || !Number.isFinite(d.slPrice)) {
          const rawP = Number.isFinite(d.end.price) && d.end.price > 0 ? d.end.price : entry;
          const minMove = Math.max(1e-7, Math.abs(entry) * 0.0008);
          let tp = entry, sl = entry;
          if (Math.abs(rawP - entry) < minMove) {
            tp = isLong ? entry * 1.03 : entry * 0.97;
            sl = isLong ? entry * 0.985 : entry * 1.015;
          } else if (isLong) {
            if (rawP > entry) { tp = rawP; sl = Math.max(1e-8, entry - (rawP - entry) * 0.5); }
            else { sl = Math.max(1e-8, rawP); tp = entry + (entry - sl) * 2; }
          } else {
            if (rawP < entry) { tp = Math.max(1e-8, rawP); sl = entry + (entry - tp) * 0.5; }
            else { sl = rawP; tp = Math.max(1e-8, entry - (sl - entry) * 2); }
          }
          d.tpPrice = tp;
          d.slPrice = sl;
        }
        const minGap = Math.max(1e-7, Math.abs(entry) * 0.0005);
        if (isLong) {
          if (d.tpPrice <= entry + minGap) d.tpPrice = entry + minGap;
          if (d.slPrice >= entry - minGap) d.slPrice = Math.max(1e-8, entry - minGap);
        } else {
          if (d.slPrice <= entry + minGap) d.slPrice = entry + minGap;
          if (d.tpPrice >= entry - minGap) d.tpPrice = Math.max(1e-8, entry - minGap);
        }
        let acctEquity = 75000;
        if (typeof window !== 'undefined') {
          const lbSt = window.__liveBrokerBridge?.getState?.();
          if (lbSt && Number.isFinite(Number(lbSt.balance)) && Number(lbSt.balance) > 0) {
            acctEquity = Number(lbSt.balance);
          } else if (typeof window.__getAccountStats === 'function') {
            const pSt = window.__getAccountStats(false);
            if (pSt && Number.isFinite(Number(pSt.equity)) && Number(pSt.equity) > 0) acctEquity = Number(pSt.equity);
          }
        }
        const riskPct = (Number.isFinite(Number(d.riskPct)) && Number(d.riskPct) > 0) ? Number(d.riskPct) : 1;
        const riskAmt = (Number.isFinite(d.riskAmt) && d.riskAmt > 0) ? d.riskAmt : Number((acctEquity * (riskPct / 100)).toFixed(2));
        const reward = Math.abs(d.tpPrice - entry);
        const risk = Math.max(1e-9, Math.abs(entry - d.slPrice));
        const rr = reward / risk;
        const qty = riskAmt / risk;
        const targetAmt = qty * reward;
        return { isLong, entry, tpPrice: d.tpPrice, slPrice: d.slPrice, reward, risk, rr, riskAmt, riskPct, targetAmt, qty, acctEquity };
      }

      findDrawingAtPoint(mx, my) {
        if (!Array.isArray(this.drawings) || this.drawings.length === 0) return null;
        const candles = (app.replay && app.replay.isSelectingCut) ? this.candles : this.getActiveCandles();
        const hiddenGroups = (app && app.hiddenDrawingGroups) || {};
        const distToSegment = (px, py, x1, y1, x2, y2) => {
          const dx = x2 - x1, dy = y2 - y1;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
          const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
          return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };
        const distToRay = (px, py, x1, y1, x2, y2, both = false) => {
          const dx = x2 - x1, dy = y2 - y1;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
          let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
          if (!both) t = Math.max(0, t);
          return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };
        const tol = 11;

        for (let i = this.drawings.length - 1; i >= 0; i--) {
          const d = this.drawings[i];
          if (!d || d.hidden || (d.group && hiddenGroups[d.group])) continue;
          if (typeof window.isDrawingVisibleOnTimeframe === 'function' && !window.isDrawingVisibleOnTimeframe(d, this.timeframe)) continue;

          if (d.type === 'hline') {
            if (Math.abs(my - this.priceToY(d.price)) <= tol) return d;
          } else if (d.type === 'vline' && d.point) {
            if (Math.abs(mx - this.resolvePointX(d.point, candles)) <= tol) return d;
          } else if (d.type === 'crossline' && d.point) {
            const vx = this.resolvePointX(d.point, candles), vy = this.priceToY(d.point.price);
            if (Math.abs(mx - vx) <= tol || Math.abs(my - vy) <= tol) return d;
          } else if (d.type === 'avwap' && d.point && candles && candles.length > 0) {
            const anchorIdx = Math.max(0, Math.min(candles.length - 1, Math.round(this.getResolvedCi(d.point, candles))));
            const ax = this.candleIndexToX(anchorIdx);
            const ay = this.priceToY((candles[anchorIdx][2] + candles[anchorIdx][3] + candles[anchorIdx][4]) / 3);
            if (Math.abs(mx - ax) <= tol || Math.hypot(mx - ax, my - ay) <= 16) return d;
            // Also hit-test along the computed AVWAP curve
            let cumV = 0, cumPV = 0;
            for (let i = anchorIdx; i < candles.length; i++) {
              const c = candles[i];
              const tp = (c[2] + c[3] + c[4]) / 3, v = Math.max(1, Number(c[5]) || 1);
              cumV += v; cumPV += tp * v;
              const px = this.candleIndexToX(i), py = this.priceToY(cumPV / cumV);
              if (Math.hypot(mx - px, my - py) <= tol + 2) return d;
            }
          } else if (d.point) {
            const tx = this.resolvePointX(d.point, candles), ty = this.priceToY(d.point.price);
            if (d.type === 'sticker' || d.type === 'pin' || d.type === 'flagmark' || ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(d.type)) {
              if (Math.abs(mx - tx) <= 22 && Math.abs(my - (ty - 8)) <= 24) return d;
            } else {
              const bx = d.type === 'callout' ? tx + 18 : tx + 6;
              const by = d.type === 'callout' ? ty - 34 : ty - 12;
              if ((mx >= bx - 12 && mx <= bx + 180 && my >= by - 10 && my <= by + 32) || Math.hypot(mx - tx, my - ty) <= 16) return d;
            }
          } else if (Array.isArray(d.pts) && d.pts.length >= 2) {
            const coords = d.pts.map(p => ({ x: this.resolvePointX(p, candles), y: this.priceToY(p.price) }));
            for (let k = 0; k < coords.length - 1; k++) {
              if (distToSegment(mx, my, coords[k].x, coords[k].y, coords[k + 1].x, coords[k + 1].y) <= tol + 2) return d;
            }
          } else if (d.start && d.end) {
            const x1 = this.resolvePointX(d.start, candles), y1 = this.priceToY(d.start.price);
            const x2 = this.resolvePointX(d.end, candles), y2 = this.priceToY(d.end.price);
            if (d.type === 'long' || d.type === 'short') {
              const norm = this.normalizePositionDrawing(d);
              const rx = Math.min(x1, x2), xRight = Math.max(rx + 64, Math.max(x1, x2));
              const ys = [this.priceToY(norm.entry), this.priceToY(norm.tpPrice), this.priceToY(norm.slPrice)];
              const topY = Math.min(...ys) - 8, botY = Math.max(...ys) + 8;
              if (mx >= rx - 8 && mx <= xRight + 8 && my >= topY && my <= botY) return d;
            } else if (['trendline', 'trendangle', 'infoline', 'arrow', 'arrowmarker', 'forecast'].includes(d.type)) {
              if (distToSegment(mx, my, x1, y1, x2, y2) <= tol) return d;
            } else if (d.type === 'hray') {
              if (mx >= x1 - 8 && Math.abs(my - y1) <= tol) return d;
            } else if (d.type === 'ray' || d.type === 'extended') {
              if (distToRay(mx, my, x1, y1, x2, y2, d.type === 'extended') <= tol) return d;
            } else {
              const rx = Math.min(x1, x2) - 8, rw = Math.max(24, Math.abs(x2 - x1) + 16);
              const ry = Math.min(y1, y2) - 8, rh = Math.max(24, Math.abs(y2 - y1) + 16);
              if (mx >= rx && mx <= rx + rw && my >= ry && my <= ry + rh) return d;
            }
          }
        }
        return null;
      }

      drawShape(ctx, d, candles, lastCandle, chartW, chartH, step, isPreview) {
        if (!d) return;
        ctx.save();
        if (isPreview) ctx.setLineDash([4, 3]);
        const applyStyle = (defCol, defW = 1.6, defDash = []) => {
          const col = d.color || defCol;
          const lw = (Number.isFinite(d.lineWidth) && d.lineWidth > 0) ? d.lineWidth : defW;
          let dash = defDash;
          if (!isPreview && d.lineStyle) {
            dash = d.lineStyle === 'dashed' ? [6, 4] : (d.lineStyle === 'dotted' ? [2, 3] : []);
          }
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          if (!isPreview) ctx.setLineDash(dash);
          return col;
        };

        const clipReplayPt = (pt) => !!(app.replay && app.replay.active && !app.replay.isSelectingCut && lastCandle && pt && pt.ts > lastCandle[0]);
        const drawArrowHead = (fx, fy, tx, ty, size = 10, filled = false) => {
          const ang = Math.atan2(ty - fy, tx - fx);
          ctx.beginPath();
          if (filled) {
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - size * Math.cos(ang - 0.42), ty - size * Math.sin(ang - 0.42));
            ctx.lineTo(tx - size * Math.cos(ang + 0.42), ty - size * Math.sin(ang + 0.42));
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - size * Math.cos(ang - 0.45), ty - size * Math.sin(ang - 0.45));
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - size * Math.cos(ang + 0.45), ty - size * Math.sin(ang + 0.45));
            ctx.stroke();
          }
        };
        const drawInfiniteRay = (sx, sy, dx, dy, both = false) => {
          const len = Math.hypot(dx, dy);
          if (len < 0.5) return;
          const ux = dx / len, uy = dy / len;
          const reach = Math.max(chartW, chartH) * 2.2;
          ctx.beginPath();
          ctx.moveTo(both ? sx - ux * reach : sx, both ? sy - uy * reach : sy);
          ctx.lineTo(sx + ux * reach, sy + uy * reach);
          ctx.stroke();
        };

        if (d.type === 'hline') {
          const ly = Math.round(this.priceToY(d.price));
          if (ly >= 0 && ly <= chartH) {
            applyStyle('#38bdf8', 1.5, [4, 4]);
            ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(chartW, ly); ctx.stroke();
          }
          ctx.restore();
          return;
        }

        if ((d.type === 'vline' || d.type === 'crossline') && d.point) {
          const vx = Math.round(this.resolvePointX(d.point, candles));
          const vy = Math.round(this.priceToY(d.point.price));
          const col = applyStyle(d.type === 'crossline' ? '#38bdf8' : '#a855f7', 1.5, [4, 4]);
          if (vx >= 0 && vx <= chartW) {
            ctx.strokeStyle = col;
            ctx.beginPath(); ctx.moveTo(vx, 0); ctx.lineTo(vx, chartH); ctx.stroke();
          }
          if (d.type === 'crossline' && vy >= 0 && vy <= chartH) {
            ctx.strokeStyle = col;
            ctx.beginPath(); ctx.moveTo(0, vy); ctx.lineTo(chartW, vy); ctx.stroke();
          }
          ctx.restore();
          return;
        }

        // Single-point directional markers, flags, pins & text/note annotations
        const textTypes = ['text', 'anchoredtext', 'note', 'pricenote', 'callout', 'comment', 'signpost', 'pricelabel', 'pin', 'flagmark', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
        if (textTypes.includes(d.type) && d.point) {
          if (clipReplayPt(d.point)) { ctx.restore(); return; }
          const tx = Math.round(this.resolvePointX(d.point, candles));
          const ty = Math.round(this.priceToY(d.point.price));
          if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(d.type)) {
            const up = d.type === 'arrowup', dn = d.type === 'arrowdown', lf = d.type === 'arrowleft';
            ctx.fillStyle = up ? '#10b981' : (dn ? '#f43f5e' : '#38bdf8');
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            if (up) { ctx.moveTo(tx, ty - 11); ctx.lineTo(tx + 9, ty); ctx.lineTo(tx + 4, ty); ctx.lineTo(tx + 4, ty + 10); ctx.lineTo(tx - 4, ty + 10); ctx.lineTo(tx - 4, ty); ctx.lineTo(tx - 9, ty); }
            else if (dn) { ctx.moveTo(tx, ty + 11); ctx.lineTo(tx + 9, ty); ctx.lineTo(tx + 4, ty); ctx.lineTo(tx + 4, ty - 10); ctx.lineTo(tx - 4, ty - 10); ctx.lineTo(tx - 4, ty); ctx.lineTo(tx - 9, ty); }
            else if (lf) { ctx.moveTo(tx - 11, ty); ctx.lineTo(tx, ty - 9); ctx.lineTo(tx, ty - 4); ctx.lineTo(tx + 10, ty - 4); ctx.lineTo(tx + 10, ty + 4); ctx.lineTo(tx, ty + 4); ctx.lineTo(tx, ty + 9); }
            else { ctx.moveTo(tx + 11, ty); ctx.lineTo(tx, ty - 9); ctx.lineTo(tx, ty - 4); ctx.lineTo(tx - 10, ty - 4); ctx.lineTo(tx - 10, ty + 4); ctx.lineTo(tx, ty + 4); ctx.lineTo(tx, ty + 9); }
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore(); return;
          }
          if (d.type === 'pin' || d.type === 'flagmark') {
            ctx.fillStyle = d.type === 'pin' ? '#38bdf8' : '#f59e0b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.3;
            if (d.type === 'pin') {
              ctx.beginPath(); ctx.arc(tx, ty - 12, 7, Math.PI, 0); ctx.lineTo(tx, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(tx, ty - 12, 2.4, 0, Math.PI * 2); ctx.fill();
            } else {
              ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 22); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(tx, ty - 22); ctx.lineTo(tx + 16, ty - 22); ctx.lineTo(tx + 12, ty - 17); ctx.lineTo(tx + 16, ty - 12); ctx.lineTo(tx, ty - 12); ctx.closePath(); ctx.fill();
            }
            ctx.restore(); return;
          }
          const rawLabel = d.type === 'pricelabel'
            ? (d.text || formatPrice(d.point.price, this.symbol))
            : (d.type === 'pricenote' ? `${formatPrice(d.point.price, this.symbol)} • ${d.text || 'Note'}` : (d.text || 'Note'));
          ctx.font = 'bold 11px -apple-system, sans-serif';
          const tw = ctx.measureText(rawLabel).width + 18;
          const bx = d.type === 'callout' ? Math.max(4, Math.min(chartW - tw - 4, tx + 18)) : Math.max(4, Math.min(chartW - tw - 4, tx + 6));
          const by = d.type === 'callout' ? Math.max(4, Math.min(chartH - 26, ty - 34)) : Math.max(4, Math.min(chartH - 26, ty - 12));
          if (d.type === 'callout' || d.type === 'signpost' || d.type === 'pricelabel' || d.type === 'pricenote') {
            ctx.strokeStyle = d.color || '#38bdf8'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + (d.type === 'signpost' ? tw / 2 : 0), by + (d.type === 'signpost' ? 22 : 11)); ctx.stroke();
          }
          const lblAccent = d.color || (d.type === 'pricelabel' ? '#2962ff' : (d.type === 'note' || d.type === 'pricenote' ? '#f59e0b' : '#38bdf8'));
          ctx.fillStyle = lblAccent;
          ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = d.type === 'pricelabel' ? (d.color || '#2962ff') : 'rgba(17, 24, 39, 0.94)';
          const rRad = d.type === 'comment' ? 11 : 4;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bx, by, tw, 22, rRad);
          else ctx.rect(bx, by, tw, 22);
          ctx.fill();
          ctx.strokeStyle = lblAccent;
          ctx.lineWidth = (Number.isFinite(d.lineWidth) && d.lineWidth > 0) ? Math.min(3, d.lineWidth) : 1.2;
          ctx.stroke();
          ctx.fillStyle = d.type === 'pricelabel' ? '#ffffff' : '#e2e8f0';
          ctx.textAlign = 'left';
          ctx.fillText(rawLabel, bx + 9, by + 14.5);
          ctx.restore();
          return;
        }

        if (d.type === 'sticker' && d.point) {
          if (clipReplayPt(d.point)) { ctx.restore(); return; }
          const sx = Math.round(this.resolvePointX(d.point, candles));
          const sy = Math.round(this.priceToY(d.point.price));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(sx, sy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = '15px -apple-system, BlinkMacSystemFont, "Segoe UI Emoji", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(d.emoji || '🎯', sx, sy + 1);
          ctx.restore();
          return;
        }

        if ((d.type === 'brush' || d.type === 'highlighter') && Array.isArray(d.pts) && d.pts.length >= 2) {
          if (clipReplayPt(d.pts[0])) { ctx.restore(); return; }
          ctx.setLineDash([]);
          const isHl = d.type === 'highlighter';
          ctx.strokeStyle = isHl ? 'rgba(250, 204, 21, 0.36)' : (d.color || '#38bdf8');
          ctx.lineWidth = isHl ? 14 : 2.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const coords = d.pts.map(p => ({ x: this.resolvePointX(p, candles), y: this.priceToY(p.price) }));
          ctx.beginPath();
          ctx.moveTo(coords[0].x, coords[0].y);
          for (let i = 1; i < coords.length - 1; i++) {
            const xc = (coords[i].x + coords[i + 1].x) / 2;
            const yc = (coords[i].y + coords[i + 1].y) / 2;
            ctx.quadraticCurveTo(coords[i].x, coords[i].y, xc, yc);
          }
          const lastC = coords[coords.length - 1];
          ctx.lineTo(lastC.x, lastC.y);
          ctx.stroke();
          ctx.restore();
          return;
        }

        // Multi-point tools (Patterns, Elliott Waves, Pitchforks, Polyline, Path, Triangle, Curve)
        const multiTools = ['pattern', 'cypher', 'headshoulders', 'abcd', 'trianglepattern', 'threedrives', 'elliott12345', 'elliottabc', 'elliottabcde', 'elliottwxy', 'elliottwxyxz', 'pitchfork', 'schiff', 'modschiff', 'insidepitchfork', 'path', 'polyline', 'triangle', 'curve'];
        if (multiTools.includes(d.type) && Array.isArray(d.pts) && d.pts.length >= 1) {
          if (clipReplayPt(d.pts[0])) { ctx.restore(); return; }
          const coords = d.pts.map(p => ({ x: this.resolvePointX(p, candles), y: this.priceToY(p.price), price: p.price }));

          if (['pitchfork', 'schiff', 'modschiff', 'insidepitchfork'].includes(d.type)) {
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
            if (isPreview) {
              coords.forEach(c => { ctx.beginPath(); ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#38bdf8'; ctx.fill(); });
            }
            if (coords.length >= 3) {
              const p0 = coords[0], p1 = coords[1], p2 = coords[2];
              const mid12 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
              let origX = p0.x, origY = p0.y;
              if (d.type === 'schiff') { origX = p0.x; origY = (p0.y + p1.y) / 2; }
              else if (d.type === 'modschiff' || d.type === 'insidepitchfork') { origX = (p0.x + p1.x) / 2; origY = (p0.y + p1.y) / 2; }
              const dx = mid12.x - origX, dy = mid12.y - origY;
              ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
              drawInfiniteRay(origX, origY, dx, dy, false);
              if (d.type === 'insidepitchfork') {
                drawInfiniteRay((origX + p1.x) / 2, (origY + p1.y) / 2, dx, dy, false);
                drawInfiniteRay((origX + p2.x) / 2, (origY + p2.y) / 2, dx, dy, false);
              } else {
                drawInfiniteRay(p1.x, p1.y, dx, dy, false);
                drawInfiniteRay(p2.x, p2.y, dx, dy, false);
              }
              ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(56,189,248,0.45)';
              drawInfiniteRay((p1.x + mid12.x) / 2, (p1.y + mid12.y) / 2, dx, dy, false);
              drawInfiniteRay((p2.x + mid12.x) / 2, (p2.y + mid12.y) / 2, dx, dy, false);
              ctx.restore();
            } else if (coords.length === 2) {
              ctx.beginPath(); ctx.moveTo(coords[0].x, coords[0].y); ctx.lineTo(coords[1].x, coords[1].y); ctx.stroke();
            }
            ctx.restore(); return;
          }

          if (d.type === 'triangle' || d.type === 'polyline' || d.type === 'path' || d.type === 'curve') {
            ctx.strokeStyle = d.type === 'triangle' ? '#10b981' : '#38bdf8';
            ctx.fillStyle = d.type === 'triangle' ? 'rgba(16,185,129,0.14)' : 'rgba(56,189,248,0.10)';
            ctx.lineWidth = 1.7;
            if (d.type === 'curve' && coords.length >= 2) {
              ctx.beginPath();
              if (coords.length === 2) { ctx.moveTo(coords[0].x, coords[0].y); ctx.lineTo(coords[1].x, coords[1].y); }
              else { ctx.moveTo(coords[0].x, coords[0].y); ctx.quadraticCurveTo(coords[1].x, coords[1].y, coords[2].x, coords[2].y); }
              ctx.stroke();
            } else if (coords.length >= 2) {
              ctx.beginPath();
              ctx.moveTo(coords[0].x, coords[0].y);
              for (let i = 1; i < coords.length; i++) ctx.lineTo(coords[i].x, coords[i].y);
              if (d.type === 'triangle' || (d.type === 'polyline' && coords.length >= 3 && !isPreview)) {
                ctx.closePath(); ctx.fill();
              }
              ctx.stroke();
              if (d.type === 'path' && coords.length >= 2) {
                const a = coords[coords.length - 2], b = coords[coords.length - 1];
                drawArrowHead(a.x, a.y, b.x, b.y, 10, false);
              }
            }
            if (isPreview) {
              coords.forEach(c => { ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(c.x, c.y, 3.2, 0, Math.PI * 2); ctx.fill(); });
            }
            ctx.restore(); return;
          }

          // Harmonic Patterns & Elliott Waves
          const tagMap = {
            pattern: ['X', 'A', 'B', 'C', 'D'],
            cypher: ['X', 'A', 'B', 'C', 'D'],
            headshoulders: ['0', 'LS', 'N1', 'H', 'N2', 'RS'],
            abcd: ['A', 'B', 'C', 'D'],
            trianglepattern: ['A', 'B', 'C', 'D'],
            threedrives: ['0', '1', 'A', '2', 'B', '3'],
            elliott12345: ['1', '2', '3', '4', '5'],
            elliottabc: ['0', 'A', 'B', 'C'],
            elliottabcde: ['0', 'A', 'B', 'C', 'D', 'E'],
            elliottwxy: ['0', 'W', 'X', 'Y'],
            elliottwxyxz: ['0', 'W', 'X', 'Y', 'X2', 'Z']
          };
          const tags = tagMap[d.type] || ['X', 'A', 'B', 'C', 'D'];
          const isEll = d.type.startsWith('elliott');
          const strokeCol = isEll ? '#a855f7' : (d.type === 'cypher' ? '#ec4899' : '#38bdf8');
          if (!isEll && coords.length >= 3) {
            ctx.fillStyle = d.type === 'cypher' ? 'rgba(236,72,153,0.14)' : 'rgba(56,189,248,0.14)';
            ctx.beginPath(); ctx.moveTo(coords[0].x, coords[0].y); ctx.lineTo(coords[1].x, coords[1].y); ctx.lineTo(coords[2].x, coords[2].y); ctx.closePath(); ctx.fill();
          }
          if (!isEll && coords.length >= 5) {
            ctx.fillStyle = d.type === 'cypher' ? 'rgba(168,85,247,0.16)' : 'rgba(41,98,255,0.16)';
            ctx.beginPath(); ctx.moveTo(coords[2].x, coords[2].y); ctx.lineTo(coords[3].x, coords[3].y); ctx.lineTo(coords[4].x, coords[4].y); ctx.closePath(); ctx.fill();
          }
          if (coords.length >= 2) {
            ctx.strokeStyle = strokeCol; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(coords[0].x, coords[0].y);
            for (let i = 1; i < coords.length; i++) ctx.lineTo(coords[i].x, coords[i].y);
            ctx.stroke();
            if (d.type === 'headshoulders' && coords.length >= 5) {
              ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#f59e0b';
              ctx.beginPath(); ctx.moveTo(coords[2].x, coords[2].y); ctx.lineTo(coords[4].x, coords[4].y); ctx.stroke();
              ctx.restore();
            } else if (!isEll && coords.length >= 3) {
              ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(148,163,184,0.55)'; ctx.lineWidth = 1;
              const leg = (p0, p1, num, den) => {
                if (!p0 || !p1 || Math.abs(den) < 1e-9) return;
                ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
                ctx.font = 'bold 9.5px monospace'; ctx.fillStyle = '#93c5fd'; ctx.textAlign = 'center';
                ctx.fillText((Math.abs(num) / Math.abs(den)).toFixed(3), (p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - 4);
              };
              if (coords.length >= 3) leg(coords[0], coords[2], coords[2].price - coords[1].price, coords[1].price - coords[0].price);
              if (coords.length >= 4) leg(coords[1], coords[3], coords[3].price - coords[2].price, coords[2].price - coords[1].price);
              if (coords.length >= 5) leg(coords[2], coords[4], coords[4].price - coords[3].price, coords[3].price - coords[2].price);
              ctx.restore();
            }
          }
          ctx.setLineDash([]);
          coords.forEach((c, idx) => {
            ctx.fillStyle = '#0b0e14'; ctx.strokeStyle = strokeCol; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(c.x, c.y, isEll ? 8.5 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            if (isEll) {
              ctx.fillText(tags[idx] || String(idx + 1), c.x, c.y + 0.5);
            } else {
              const isPeak = idx > 0 && coords[idx - 1].y > c.y;
              ctx.fillText(tags[idx] || String(idx), c.x, c.y + (isPeak ? -10 : 12));
            }
          });
          ctx.restore(); return;
        }

        if (d.type === 'zoom') {
          const xStart = d.startX !== undefined ? d.startX : this.resolvePointX(d.start, candles);
          const xEnd = d.currentX !== undefined ? d.currentX : this.resolvePointX(d.current || d.end, candles);
          const lx = Math.min(xStart, xEnd), rw = Math.max(2, Math.abs(xEnd - xStart));
          ctx.fillStyle = 'rgba(41, 98, 255, 0.16)'; ctx.fillRect(lx, 0, rw, chartH);
          ctx.setLineDash([4, 3]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(lx, 0, rw, chartH);
          ctx.restore(); return;
        }

        if (d.type === 'avwap' && d.point && candles && candles.length > 0) {
          const anchorIdx = Math.max(0, Math.min(candles.length - 1, Math.round(this.getResolvedCi(d.point, candles))));
          const ax = this.candleIndexToX(anchorIdx);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax, chartH); ctx.stroke(); ctx.setLineDash([]);

          const avData = (typeof window !== 'undefined' && typeof window.computeAnchoredVwapWithBands === 'function')
            ? window.computeAnchoredVwapWithBands(candles, anchorIdx)
            : (() => {
              let cumV = 0, cumPV = 0, cumPV2 = 0;
              const pts = [];
              for (let i = anchorIdx; i < candles.length; i++) {
                const c = candles[i], tp = (c[2] + c[3] + c[4]) / 3, vol = Math.max(1, Number(c[5]) || 1);
                cumV += vol; cumPV += tp * vol; cumPV2 += tp * tp * vol;
                const vw = cumPV / cumV;
                const st = Math.sqrt(Math.max(0, (cumPV2 / cumV) - vw * vw));
                pts.push({ idx: i, vwap: vw, upper1: vw + st, lower1: vw - st, upper2: vw + 2 * st, lower2: vw - 2 * st });
              }
              return pts.length ? { points: pts, lastVwap: pts[pts.length - 1].vwap } : null;
            })();

          if (avData && avData.points.length > 0) {
            const pts = avData.points;
            // Shaded ±1σ value channel
            ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
            ctx.beginPath();
            pts.forEach((p, k) => {
              const px = this.candleIndexToX(p.idx), py = this.priceToY(p.upper1);
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            for (let k = pts.length - 1; k >= 0; k--) {
              ctx.lineTo(this.candleIndexToX(pts[k].idx), this.priceToY(pts[k].lower1));
            }
            ctx.closePath();
            ctx.fill();

            // ±1σ & ±2σ StDev bands
            const drawBandCurve = (key, dash, col) => {
              ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(dash); ctx.beginPath();
              pts.forEach((p, k) => {
                const px = this.candleIndexToX(p.idx), py = this.priceToY(p[key]);
                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              });
              ctx.stroke();
            };
            drawBandCurve('upper1', [4, 3], 'rgba(56, 189, 248, 0.48)');
            drawBandCurve('lower1', [4, 3], 'rgba(56, 189, 248, 0.48)');
            drawBandCurve('upper2', [2, 4], 'rgba(14, 165, 233, 0.30)');
            drawBandCurve('lower2', [2, 4], 'rgba(14, 165, 233, 0.30)');
            ctx.setLineDash([]);

            // Primary Anchored VWAP line
            ctx.strokeStyle = d.color || '#38bdf8';
            ctx.lineWidth = (Number.isFinite(d.lineWidth) && d.lineWidth > 0) ? Math.min(4, d.lineWidth) : 2;
            ctx.beginPath();
            pts.forEach((p, k) => {
              const px = this.candleIndexToX(p.idx), py = this.priceToY(p.vwap);
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            ctx.stroke();

            const lastVwap = avData.lastVwap;
            const ay = this.priceToY((candles[anchorIdx][2] + candles[anchorIdx][3] + candles[anchorIdx][4]) / 3);
            ctx.fillStyle = d.color || '#38bdf8'; ctx.beginPath(); ctx.arc(ax, ay, 4, 0, Math.PI * 2); ctx.fill();
            const endY = this.priceToY(lastVwap), endX = Math.min(chartW - 95, this.candleIndexToX(candles.length - 1) + 6);
            ctx.fillStyle = 'rgba(14, 165, 233, 0.9)'; ctx.fillRect(endX, endY - 9, 92, 17);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(`AVWAP ${formatPrice(lastVwap, this.symbol)}`, endX + 4, endY);
          }
          ctx.restore(); return;
        }

        if (!d.start || !d.end) { ctx.restore(); return; }
        if (clipReplayPt(d.start) && clipReplayPt(d.end)) { ctx.restore(); return; }

        const x1 = this.resolvePointX(d.start, candles), y1 = this.priceToY(d.start.price);
        const x2 = this.resolvePointX(d.end, candles), y2 = this.priceToY(d.end.price);

        if (d.type === 'trendline' || d.type === 'trendangle') {
          const col = applyStyle('#38bdf8', 2, []);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          if (d.type === 'trendangle') {
            ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(56,189,248,0.55)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + 52, y1); ctx.stroke(); ctx.restore();
            const deg = ((-Math.atan2(y2 - y1, x2 - x1)) * 180 / Math.PI).toFixed(1);
            ctx.fillStyle = col; ctx.font = 'bold 10.5px monospace'; ctx.textAlign = 'left';
            ctx.fillText(`${deg}°`, x1 + 26, y1 + (y2 < y1 ? -8 : 14));
          }
        } else if (['ray', 'extended', 'hray', 'infoline', 'arrow', 'arrowmarker'].includes(d.type)) {
          const defCol = d.type === 'infoline' ? '#f59e0b' : (d.type === 'arrowmarker' ? '#10b981' : '#38bdf8');
          const col = applyStyle(defCol, d.type === 'arrowmarker' ? 3 : 1.8, []);
          ctx.fillStyle = col;
          if (d.type === 'hray') { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(chartW, y1); ctx.stroke(); }
          else if (d.type === 'ray' || d.type === 'extended') drawInfiniteRay(x1, y1, x2 - x1, y2 - y1, d.type === 'extended');
          else { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
          if (d.type === 'arrow' || d.type === 'arrowmarker') drawArrowHead(x1, y1, x2, y2, d.type === 'arrowmarker' ? 14 : 10, d.type === 'arrowmarker');
          else if (d.type === 'infoline') {
            const diff = d.end.price - d.start.price, pct = d.start.price ? ((diff / d.start.price) * 100).toFixed(2) : '0.00';
            const bars = Math.abs(Math.round((d.end.ci || 0) - (d.start.ci || 0)));
            ctx.fillStyle = '#0f172a'; ctx.fillRect((x1 + x2) / 2 - 46, (y1 + y2) / 2 - 18, 96, 17);
            ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
            ctx.fillText(`${diff >= 0 ? '+' : ''}${pct}% • ${bars}b`, (x1 + x2) / 2 + 2, (y1 + y2) / 2 - 6);
          }
        } else if (['channel', 'regression', 'flatchannel', 'disjoint'].includes(d.type)) {
          ctx.strokeStyle = d.type === 'regression' ? '#f59e0b' : '#38bdf8'; ctx.lineWidth = 1.5;
          if (d.type === 'regression' && candles && candles.length > 4) {
            const i1 = Math.max(0, Math.min(candles.length - 1, Math.round(Math.min(d.start.ci, d.end.ci))));
            const i2 = Math.max(i1 + 1, Math.min(candles.length - 1, Math.round(Math.max(d.start.ci, d.end.ci))));
            const n = i2 - i1 + 1;
            let sx = 0, sy = 0, sxx = 0, sxy = 0;
            for (let i = i1; i <= i2; i++) { const x = i - i1, y = candles[i][4]; sx += x; sy += y; sxx += x * x; sxy += x * y; }
            const denom = Math.max(1e-9, n * sxx - sx * sx), m = (n * sxy - sx * sy) / denom, b = (sy - m * sx) / n;
            let ss = 0; for (let i = i1; i <= i2; i++) ss += Math.pow(candles[i][4] - (m * (i - i1) + b), 2);
            const sigma = Math.sqrt(ss / Math.max(1, n)) * 2;
            const lx1 = this.candleIndexToX(i1), lx2 = this.candleIndexToX(i2);
            const ym1 = this.priceToY(b), ym2 = this.priceToY(m * (i2 - i1) + b);
            const yu1 = this.priceToY(b + sigma), yu2 = this.priceToY(m * (i2 - i1) + b + sigma);
            const yd1 = this.priceToY(b - sigma), yd2 = this.priceToY(m * (i2 - i1) + b - sigma);
            ctx.fillStyle = 'rgba(245,158,11,0.10)';
            ctx.beginPath(); ctx.moveTo(lx1, yu1); ctx.lineTo(lx2, yu2); ctx.lineTo(lx2, yd2); ctx.lineTo(lx1, yd1); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(lx1, ym1); ctx.lineTo(lx2, ym2); ctx.stroke();
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(lx1, yu1); ctx.lineTo(lx2, yu2); ctx.moveTo(lx1, yd1); ctx.lineTo(lx2, yd2); ctx.stroke();
          } else if (d.type === 'flatchannel') {
            const topY = Math.min(y1, y2), botY = Math.max(y1, y2);
            ctx.fillStyle = 'rgba(56,189,248,0.10)';
            ctx.beginPath(); ctx.moveTo(x1, botY); ctx.lineTo(x2, topY); ctx.lineTo(x2, botY); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x1, botY); ctx.lineTo(x2, botY); ctx.moveTo(x1, botY); ctx.lineTo(x2, topY); ctx.stroke();
          } else if (d.type === 'disjoint') {
            const off = Math.max(24, Math.abs(y2 - y1) * 0.45);
            ctx.fillStyle = 'rgba(56,189,248,0.10)';
            ctx.beginPath(); ctx.moveTo(x1, y1 - off); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + off); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x1, y1 - off); ctx.lineTo(x2, y2); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 + off); ctx.stroke();
          } else {
            const off = 38;
            ctx.fillStyle = 'rgba(56,189,248,0.08)';
            ctx.beginPath(); ctx.moveTo(x1, y1 - off); ctx.lineTo(x2, y2 - off); ctx.lineTo(x2, y2 + off); ctx.lineTo(x1, y1 + off); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x1, y1 - off); ctx.lineTo(x2, y2 - off); ctx.moveTo(x1, y1 + off); ctx.lineTo(x2, y2 + off); ctx.stroke();
            ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
        } else if (['circle', 'ellipse', 'arc', 'doublecurve'].includes(d.type)) {
          const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
          ctx.fillStyle = 'rgba(168,85,247,0.14)'; ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.6;
          if (d.type === 'arc') {
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, Math.min(y1, y2) - Math.max(30, Math.abs(x2 - x1) * 0.35), x2, y2); ctx.stroke();
          } else if (d.type === 'doublecurve') {
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.bezierCurveTo(x1 + (x2 - x1) * 0.3, y2, x1 + (x2 - x1) * 0.7, y1, x2, y2); ctx.stroke();
          } else {
            const rx = d.type === 'circle' ? Math.hypot(x2 - x1, y2 - y1) / 2 : Math.max(4, Math.abs(x2 - x1) / 2);
            const ry = d.type === 'circle' ? rx : Math.max(4, Math.abs(y2 - y1) / 2);
            ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(4, rx), Math.max(4, ry), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        } else if (d.type === 'rotatedrect') {
          const dx = x2 - x1, dy = y2 - y1, len = Math.max(12, Math.hypot(dx, dy)), nx = (-dy / len) * 26, ny = (dx / len) * 26;
          ctx.fillStyle = 'rgba(56,189,248,0.14)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x1 - nx, y1 - ny); ctx.lineTo(x2 - nx, y2 - ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (d.type === 'table') {
          const rx = Math.min(x1, x2), ry = Math.min(y1, y2), rw = Math.max(96, Math.abs(x2 - x1)), rh = Math.max(66, Math.abs(y2 - y1));
          ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.3; ctx.fillRect(rx, ry, rw, rh); ctx.strokeRect(rx, ry, rw, rh);
          for (let r = 1; r < 3; r++) { ctx.beginPath(); ctx.moveTo(rx, ry + (rh * r) / 3); ctx.lineTo(rx + rw, ry + (rh * r) / 3); ctx.stroke(); }
          for (let c = 1; c < 3; c++) { ctx.beginPath(); ctx.moveTo(rx + (rw * c) / 3, ry); ctx.lineTo(rx + (rw * c) / 3, ry + rh); ctx.stroke(); }
        } else if (['measure', 'pricerange', 'daterange', 'pricedaterange', 'forecast', 'projection', 'barspattern', 'ghostfeed'].includes(d.type)) {
          const rx = Math.min(x1, x2), ry = Math.min(y1, y2), rw = Math.max(8, Math.abs(x2 - x1)), rh = Math.max(8, Math.abs(y2 - y1));
          const diff = d.end.price - d.start.price, pct = d.start.price ? ((diff / d.start.price) * 100) : 0;
          const bars = Math.max(1, Math.abs(Math.round((d.end.ci || 0) - (d.start.ci || 0))));
          if (d.type === 'forecast' || d.type === 'projection') {
            ctx.strokeStyle = diff >= 0 ? '#10b981' : '#f43f5e'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            if (d.type === 'projection') {
              const rad = Math.max(20, Math.hypot(x2 - x1, y2 - y1));
              const ang = Math.atan2(y2 - y1, x2 - x1);
              ctx.fillStyle = 'rgba(56,189,248,0.12)';
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.arc(x1, y1, rad, ang - 0.3, ang + 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left';
            ctx.fillText(`${diff >= 0 ? '+' : ''}${pct.toFixed(2)}%`, x2 + 6, y2);
          } else if (d.type === 'barspattern' || d.type === 'ghostfeed') {
            const countBars = Math.max(6, Math.min(24, bars || 12));
            const i1 = candles && candles.length ? Math.max(0, Math.min(candles.length - 1, Math.round(Math.min(d.start.ci, d.end.ci)))) : 0;
            const bStep = Math.max(4, step);
            ctx.strokeStyle = '#38bdf8'; ctx.fillStyle = 'rgba(56,189,248,0.35)'; ctx.lineWidth = 1;
            for (let k = 0; k < countBars; k++) {
              const gx = x2 + k * bStep + 6;
              let go = d.end.price, gc = d.end.price, gh = d.end.price, gl = d.end.price;
              if (d.type === 'barspattern' && candles && candles[i1 + k] && candles[i1]) {
                const ref = candles[i1][4] || 1, sr = candles[i1 + k];
                const mult = (d.end.price || 1) / ref;
                go = sr[1] * mult; gh = sr[2] * mult; gl = sr[3] * mult; gc = sr[4] * mult;
              } else {
                const wave = Math.sin(k * 0.85) * (Math.abs(diff) * 0.25 || d.end.price * 0.004);
                go = d.start.price + (diff * k) / countBars; gc = go + wave; gh = Math.max(go, gc) + Math.abs(wave) * 0.4; gl = Math.min(go, gc) - Math.abs(wave) * 0.4;
              }
              const yo = this.priceToY(go), yc = this.priceToY(gc), yh = this.priceToY(gh), yl = this.priceToY(gl);
              ctx.strokeStyle = gc >= go ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.75)';
              ctx.fillStyle = gc >= go ? 'rgba(16,185,129,0.35)' : 'rgba(244,63,94,0.35)';
              ctx.beginPath(); ctx.moveTo(gx, yh); ctx.lineTo(gx, yl); ctx.stroke();
              ctx.fillRect(gx - Math.max(1.5, bStep * 0.3), Math.min(yo, yc), Math.max(3, bStep * 0.6), Math.max(2, Math.abs(yc - yo)));
            }
          } else {
            const isBull = diff >= 0;
            const mainCol = isBull ? '#2962ff' : '#f23645';
            const fillCol = isBull ? 'rgba(41, 98, 255, 0.16)' : 'rgba(242, 54, 69, 0.16)';
            ctx.fillStyle = fillCol;
            ctx.fillRect(rx, ry, rw, rh);
            ctx.setLineDash([]);
            ctx.strokeStyle = mainCol;
            ctx.lineWidth = 1.4;
            const midX = rx + rw / 2, midY = ry + rh / 2;
            if (d.type !== 'daterange' && rh > 10) {
              ctx.beginPath(); ctx.moveTo(midX, y1); ctx.lineTo(midX, y2); ctx.stroke();
              drawArrowHead(midX, y1, midX, y2, 7.5, false);
            }
            if (d.type !== 'pricerange' && rw > 10) {
              ctx.beginPath(); ctx.moveTo(x1, midY); ctx.lineTo(x2, midY); ctx.stroke();
              drawArrowHead(x1, midY, x2, midY, 7.5, false);
            }

            // Compute bar volume & human duration for bottom solid badge
            let volSum = 0;
            let durStr = '';
            if (candles && candles.length > 0) {
              const iStart = Math.max(0, Math.min(candles.length - 1, Math.round(Math.min(d.start.ci || 0, d.end.ci || 0))));
              const iEnd = Math.max(iStart, Math.min(candles.length - 1, Math.round(Math.max(d.start.ci || 0, d.end.ci || 0))));
              for (let i = iStart; i <= iEnd; i++) {
                volSum += (Number(candles[i]?.[5]) || 0);
              }
              const t1 = candles[iStart]?.[0] || d.start.ts || 0;
              const t2 = candles[iEnd]?.[0] || d.end.ts || 0;
              let spanSec = Math.abs(t2 - t1);
              if (spanSec > 1e11) spanSec = Math.round(spanSec / 1000);
              if (!spanSec) spanSec = bars * (this.timeframe || 15) * 60;
              const days = Math.floor(spanSec / 86400);
              const hrs = Math.floor((spanSec % 86400) / 3600);
              const mins = Math.max(1, Math.floor((spanSec % 3600) / 60));
              if (days > 0) durStr = hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
              else if (hrs > 0) durStr = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
              else durStr = `${mins}m`;
            } else {
              const spanMin = bars * (this.timeframe || 15);
              durStr = spanMin >= 1440 ? `${Math.round(spanMin / 1440)}d` : (spanMin >= 60 ? `${Math.round(spanMin / 60)}h` : `${spanMin}m`);
            }
            const fmtVol = (v) => {
              if (!Number.isFinite(v) || v <= 0) return '0';
              if (v >= 1e9) return (v / 1e9).toFixed(2) + ' B';
              if (v >= 1e6) return (v / 1e6).toFixed(2) + ' M';
              if (v >= 1e3) return (v / 1e3).toFixed(2) + ' K';
              return v.toFixed(0);
            };
            const fmtDelta = (val) => {
              const absV = Math.abs(val);
              const dec = absV >= 100 ? 2 : (absV >= 1 ? 2 : 4);
              return (val < 0 ? '−' : '') + absV.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
            };
            const absDiff = Math.abs(diff);
            const tickStep = absDiff >= 100 ? 0.01 : (absDiff >= 1 ? 0.001 : 0.0001);
            const ticks = Math.round(diff / tickStep);
            const ticksTxt = (ticks < 0 ? '−' : '') + Math.abs(ticks).toLocaleString('en-US');
            const pctTxt = (pct < 0 ? '−' : '') + Math.abs(pct).toFixed(2) + '%';

            const lines = [];
            if (d.type !== 'daterange') lines.push(`${fmtDelta(diff)} (${pctTxt}) ${ticksTxt}`);
            if (d.type !== 'pricerange') {
              lines.push(`${bars} bar${bars === 1 ? '' : 's'}, ${durStr}`);
              lines.push(`Vol ${fmtVol(volSum)}`);
            }

            ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
            const maxTW = Math.max(...lines.map(l => ctx.measureText(l).width));
            const pillW = Math.round(maxTW + 22);
            const lineH = 17;
            const pillH = lines.length * lineH + 12;
            const pillX = Math.max(6, Math.min(chartW - pillW - 6, Math.round(midX - pillW / 2)));
            let pillY = Math.round(ry + rh + 9);
            if (pillY + pillH > chartH - 6) pillY = Math.max(6, Math.round(ry - pillH - 9));

            ctx.fillStyle = mainCol;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(pillX, pillY, pillW, pillH, 6);
            else ctx.rect(pillX, pillY, pillW, pillH);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            lines.forEach((l, li) => {
              ctx.fillText(l, pillX + pillW / 2, pillY + 9 + li * lineH + 5);
            });
          }
        } else if (['cycliclines', 'timecycles', 'sineline'].includes(d.type)) {
          const span = Math.max(18, Math.abs(x2 - x1)), startC = Math.min(x1, x2);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.3;
          if (d.type === 'sineline') {
            const amp = Math.max(12, Math.abs(y2 - y1) * 0.5), midY = (y1 + y2) / 2;
            ctx.beginPath();
            for (let px = Math.max(0, startC - span); px <= chartW; px += 4) {
              const py = midY + Math.sin(((px - startC) / span) * Math.PI * 2) * amp;
              if (px <= Math.max(0, startC - span) + 1) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          } else {
            ctx.setLineDash([4, 3]);
            for (let cxPos = startC % span; cxPos <= chartW; cxPos += span) {
              ctx.beginPath(); ctx.moveTo(cxPos, 0); ctx.lineTo(cxPos, chartH); ctx.stroke();
              if (d.type === 'timecycles') {
                ctx.beginPath(); ctx.arc(cxPos + span / 2, chartH - 18, span / 2, Math.PI, 0); ctx.stroke();
              }
            }
          }
        } else if (['fibext', 'fibchannel', 'fibtime', 'fibfan', 'trendfibtime', 'fibcircles', 'fibspiral', 'fibarcs', 'fibwedge', 'pitchfan', 'gannbox', 'gannsquarefixed', 'gannsquare', 'gannfan'].includes(d.type)) {
          const rx = Math.min(x1, x2), ry = Math.min(y1, y2), rw = Math.max(10, Math.abs(x2 - x1)), rh = Math.max(10, Math.abs(y2 - y1));
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.2;
          if (d.type === 'gannbox' || d.type === 'gannsquarefixed' || d.type === 'gannsquare') {
            const boxH = d.type === 'gannsquarefixed' ? rw : rh;
            ctx.strokeRect(rx, ry, rw, boxH);
            [0.25, 0.5, 0.75].forEach(r => {
              ctx.beginPath(); ctx.moveTo(rx + rw * r, ry); ctx.lineTo(rx + rw * r, ry + boxH);
              ctx.moveTo(rx, ry + boxH * r); ctx.lineTo(rx + rw, ry + boxH * r); ctx.stroke();
            });
            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rw, ry + boxH); ctx.moveTo(rx, ry + boxH); ctx.lineTo(rx + rw, ry); ctx.stroke();
            if (d.type === 'gannsquare' || d.type === 'gannsquarefixed') {
              ctx.beginPath(); ctx.ellipse(rx + rw / 2, ry + boxH / 2, rw / 2, boxH / 2, 0, 0, Math.PI * 2); ctx.stroke();
            }
          } else if (d.type === 'gannfan' || d.type === 'fibfan' || d.type === 'pitchfan') {
            const mults = d.type === 'gannfan' ? [0.125, 0.25, 0.33, 0.5, 1, 2, 3, 4, 8] : [0.236, 0.382, 0.5, 0.618, 0.786, 1];
            mults.forEach(m => { drawInfiniteRay(x1, y1, (x2 - x1) || 40, ((y2 - y1) || -40) * m, false); });
          } else if (d.type === 'fibtime' || d.type === 'trendfibtime') {
            const seq = d.type === 'fibtime' ? [0, 1, 2, 3, 5, 8, 13, 21] : [0, 0.382, 0.618, 1, 1.618, 2.618];
            const baseSpan = d.type === 'fibtime' ? ((x2 - x1) * 0.25 || 20) : ((x2 - x1) || 40);
            seq.forEach(f => { const fx = x1 + baseSpan * f; ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, chartH); ctx.stroke(); });
          } else if (d.type === 'fibcircles' || d.type === 'fibarcs') {
            const rad = Math.max(16, Math.hypot(x2 - x1, y2 - y1));
            [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618].forEach(r => {
              ctx.beginPath();
              if (d.type === 'fibarcs') ctx.arc(x1, y1, rad * r, 0, Math.PI);
              else ctx.arc(x1, y1, rad * r, 0, Math.PI * 2);
              ctx.stroke();
            });
          } else if (d.type === 'fibspiral') {
            ctx.beginPath();
            for (let t = 0; t < Math.PI * 6; t += 0.12) {
              const rr = 4 * Math.exp(0.30635 * t);
              const px = x1 + rr * Math.cos(t), py = y1 + rr * Math.sin(t);
              if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          } else if (d.type === 'fibwedge') {
            const rad = Math.max(24, Math.hypot(x2 - x1, y2 - y1));
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.moveTo(x1, y1); ctx.lineTo(x2, y1); ctx.stroke();
            [0.382, 0.5, 0.618, 0.786, 1].forEach(r => { ctx.beginPath(); ctx.arc(x1, y1, rad * r, -Math.PI / 2, 0.2); ctx.stroke(); });
          } else if (d.type === 'fibchannel') {
            [0, 0.382, 0.618, 1, 1.618].forEach(r => {
              const off = r * 44;
              ctx.beginPath(); ctx.moveTo(x1, y1 + off); ctx.lineTo(x2, y2 + off); ctx.stroke();
            });
          } else {
            [0, 0.382, 0.618, 1, 1.618, 2.618].forEach(r => {
              const ly = this.priceToY(d.start.price + (d.end.price - d.start.price) * r);
              ctx.beginPath(); ctx.moveTo(rx, ly); ctx.lineTo(rx + Math.max(80, rw), ly); ctx.stroke();
              ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 9.5px monospace'; ctx.fillText(String(r), rx + 4, ly - 3);
            });
          }
        } else if (d.type === 'rect') {
          const rx = Math.min(x1, x2), ry = Math.min(y1, y2), rw = Math.max(4, Math.abs(x2 - x1)), rh = Math.max(4, Math.abs(y2 - y1));
          const col = applyStyle('#38bdf8', 1.5, []);
          ctx.fillStyle = d.color ? `${d.color}26` : 'rgba(56, 189, 248, 0.14)'; ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeRect(rx, ry, rw, rh);
        } else if (d.type === 'fib') {
          const leftX = Math.min(x1, x2), spanW = Math.max(80, Math.abs(x2 - x1)), ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
          const pStart = d.start.price, pEnd = d.end.price;
          const yGoldenTop = this.priceToY(pEnd + (pStart - pEnd) * 0.618), yGoldenBot = this.priceToY(pEnd + (pStart - pEnd) * 0.382);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
          ctx.fillRect(leftX, Math.min(yGoldenTop, yGoldenBot), spanW, Math.abs(yGoldenBot - yGoldenTop));
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.font = 'bold 10px monospace';
          ratios.forEach(r => {
            const lvlP = pEnd + (pStart - pEnd) * r, ly = Math.round(this.priceToY(lvlP));
            const col = r === 0.618 ? '#fbbf24' : (r === 0.5 ? '#34d399' : (r === 0 || r === 1 ? '#38bdf8' : '#94a3b8'));
            ctx.strokeStyle = col; ctx.setLineDash(r === 0 || r === 1 ? [] : [4, 3]);
            ctx.beginPath(); ctx.moveTo(leftX, ly); ctx.lineTo(leftX + spanW, ly); ctx.stroke();
            ctx.fillStyle = col; ctx.textAlign = 'left';
            ctx.fillText(`${r} (${formatPrice(lvlP, this.symbol)})`, leftX + 4, ly - 3);
          });
        } else if (d.type === 'long' || d.type === 'short') {
          const norm = this.normalizePositionDrawing(d);
          const { isLong, entry, tpPrice: target, slPrice: stop, reward, risk, rr, riskAmt, targetAmt, qty } = norm;
          const rx = Math.min(x1, x2), xRight = Math.max(rx + 64, Math.max(x1, x2)), rw = xRight - rx;
          const yEntry = this.priceToY(entry), yTp = this.priceToY(target), ySl = this.priceToY(stop);
          const tpTop = Math.min(yEntry, yTp), tpH = Math.max(4, Math.abs(yEntry - yTp));
          const slTop = Math.min(yEntry, ySl), slH = Math.max(4, Math.abs(yEntry - ySl));
          const boxTop = Math.min(tpTop, slTop), boxBot = Math.max(tpTop + tpH, slTop + slH);

          const isSelected = this.selectedDrawing === d;
          const isDraggingThis = (this.draggingDrawingHandle && this.draggingDrawingHandle.drawing === d) || (this.draggingDrawingBody && this.draggingDrawingBody.drawing === d);
          const isHovered = !isPreview && this.mouseX >= (rx - 10) && this.mouseX <= (xRight + 10) && this.mouseY >= (boxTop - 10) && this.mouseY <= (boxBot + 10);
          const showControls = isSelected || isHovered || isDraggingThis || isPreview;

          if (!isPreview) {
            this._posBodyBoxes.push({ x1: rx, y1: boxTop, x2: xRight, y2: boxBot, drawing: d });
            this._posHandleBoxes.push(
              { x: rx, y: yTp, handle: 'target', drawing: d },
              { x: rx, y: yEntry, handle: 'entry', drawing: d },
              { x: xRight, y: yEntry, handle: 'width', drawing: d },
              { x: rx, y: ySl, handle: 'stop', drawing: d }
            );
          }

          ctx.fillStyle = 'rgba(8, 153, 129, 0.24)'; ctx.fillRect(rx, tpTop, rw, tpH);
          ctx.strokeStyle = showControls ? 'rgba(8, 153, 129, 0.7)' : 'rgba(8, 153, 129, 0.35)';
          ctx.lineWidth = 1; ctx.strokeRect(rx, tpTop, rw, tpH);

          ctx.fillStyle = 'rgba(242, 54, 69, 0.24)'; ctx.fillRect(rx, slTop, rw, slH);
          ctx.strokeStyle = showControls ? 'rgba(242, 54, 69, 0.7)' : 'rgba(242, 54, 69, 0.35)';
          ctx.strokeRect(rx, slTop, rw, slH);

          ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'; ctx.lineWidth = 1.25;
          ctx.beginPath(); ctx.moveTo(rx, yEntry); ctx.lineTo(xRight, yEntry); ctx.stroke();

          if (showControls) {
            const drawHandleCircle = (hx, hy) => {
              ctx.beginPath();
              ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
              ctx.fillStyle = '#06090f';
              ctx.fill();
              ctx.strokeStyle = '#2962ff';
              ctx.lineWidth = 2.2;
              ctx.stroke();
            };
            const drawBadgePill = (lines, bgCol, cx, py, borderCol = null) => {
              ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
              const maxW = Math.max(...lines.map(l => ctx.measureText(l).width));
              const pw = Math.round(maxW + 20);
              const lineH = 16;
              const ph = lines.length * lineH + 10;
              const px = Math.max(6, Math.min(chartW - pw - 6, Math.round(cx - pw / 2)));
              const clampedY = Math.max(4, Math.min(chartH - ph - 4, Math.round(py)));
              ctx.fillStyle = bgCol;
              ctx.beginPath();
              if (ctx.roundRect) ctx.roundRect(px, clampedY, pw, ph, 5);
              else ctx.rect(px, clampedY, pw, ph);
              ctx.fill();
              if (borderCol) {
                ctx.strokeStyle = borderCol;
                ctx.lineWidth = 1.2;
                ctx.stroke();
              }
              ctx.fillStyle = '#ffffff';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              lines.forEach((l, li) => {
                ctx.fillText(l, px + pw / 2, clampedY + 6 + li * lineH + lineH / 2 - 1);
              });
            };

            const dec = Math.abs(entry) >= 100 ? 2 : (Math.abs(entry) >= 1 ? 2 : 4);
            const fmtN = (n) => Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
            const tickStep = Math.abs(entry) >= 100 ? 0.01 : (Math.abs(entry) >= 1 ? 0.001 : 0.0001);
            const tpPct = ((reward / (entry || 1)) * 100).toFixed(3);
            const slPct = ((risk / (entry || 1)) * 100).toFixed(3);
            const tpTicks = Math.round(reward / tickStep).toLocaleString('en-US');
            const slTicks = Math.round(risk / tickStep).toLocaleString('en-US');
            const curP = lastCandle ? lastCandle[4] : entry;
            const openPnl = isLong ? (curP - entry) * qty : (entry - curP) * qty;
            const pnlPrefix = openPnl < 0 ? '−' : '';
            const qtyStr = qty >= 1 ? qty.toFixed(2) : qty.toFixed(3);
            const midBoxX = rx + rw / 2;

            // Target pill
            const targetPillText = `Target: ${fmtN(reward)} (${tpPct}%) ${tpTicks}, Amount: ${targetAmt.toFixed(2)}`;
            const targetY = isLong ? (yTp - 32) : (yTp + 10);
            drawBadgePill([targetPillText], '#089981', midBoxX, targetY);

            // Stop pill
            const stopPillText = `Stop: ${fmtN(risk)} (${slPct}%) ${slTicks}, Amount: ${riskAmt}`;
            const stopY = isLong ? (ySl + 10) : (ySl - 32);
            drawBadgePill([stopPillText], '#f23645', midBoxX, stopY);

            // Entry Open PnL / Qty / R:R pill
            const pnlBg = openPnl >= 0 ? '#089981' : '#f23645';
            const entryLine1 = `Open PnL: ${pnlPrefix}${Math.abs(openPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Qty: ${qtyStr}`;
            const entryLine2 = `Risk ${norm.riskPct || 1}% ($${riskAmt}) • R:R ${rr.toFixed(2)}`;
            const entryPillY = isLong ? (yEntry - 48) : (yEntry + 12);
            drawBadgePill([entryLine1, entryLine2], pnlBg, midBoxX, entryPillY, 'rgba(255,255,255,0.85)');

            // Interactive One-Click Place Bracket Order Button (Broker / Paper)
            if (!isPreview) {
              const btnLbl = '⚡ Place Order';
              ctx.font = 'bold 10.5px -apple-system, BlinkMacSystemFont, sans-serif';
              const bw = Math.round(ctx.measureText(btnLbl).width + 16);
              const bh = 20;
              const bx = Math.max(6, Math.min(chartW - bw - 6, Math.round(xRight - bw)));
              const by = Math.max(4, Math.min(chartH - bh - 4, Math.round(yEntry - bh / 2)));
              ctx.fillStyle = '#2962ff';
              ctx.beginPath();
              if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 5);
              else ctx.rect(bx, by, bw, bh);
              ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.75)';
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(btnLbl, bx + bw / 2, by + bh / 2);
              this._posOrderBtns.push({ x1: bx, y1: by, x2: bx + bw, y2: by + bh, drawing: d });
            }

            drawHandleCircle(rx, yTp);
            drawHandleCircle(rx, yEntry);
            drawHandleCircle(xRight, yEntry);
            drawHandleCircle(rx, ySl);
          }
        } else if (d.type === 'frvp' && candles && candles.length > 0) {
          const ci1 = Math.round(this.getResolvedCi(d.start, candles));
          const ci2 = Math.round(this.getResolvedCi(d.end, candles));
          const i1 = Math.max(0, Math.min(candles.length - 1, Math.min(ci1, ci2)));
          const i2 = Math.max(0, Math.min(candles.length - 1, Math.max(ci1, ci2)));
          const leftX = Math.min(x1, x2);
          const rightX = Math.max(x1, x2);
          const spanW = Math.max(60, rightX - leftX);

          const frvpProf = (typeof window !== 'undefined' && typeof window.computeFixedRangeVolumeProfile === 'function')
            ? window.computeFixedRangeVolumeProfile(candles, i1, i2, 24)
            : null;

          let lo = Infinity, hi = -Infinity;
          for (let i = i1; i <= i2; i++) {
            if (candles[i][3] < lo) lo = candles[i][3];
            if (candles[i][2] > hi) hi = candles[i][2];
          }
          if (!Number.isFinite(lo) || hi <= lo) { lo = Math.min(d.start.price, d.end.price); hi = Math.max(d.start.price, d.end.price) + 1e-6; }

          const prof = frvpProf || (() => {
            const bins = 24, stepP = (hi - lo) / bins;
            const rows = Array.from({ length: bins }, (_, idx) => ({ idx, low: lo + idx * stepP, high: lo + (idx + 1) * stepP, mid: lo + (idx + 0.5) * stepP, buyVol: 0, sellVol: 0, totalVol: 0 }));
            let totalVolume = 0, buyTotal = 0, sellTotal = 0;
            for (let i = i1; i <= i2; i++) {
              const c = candles[i], vol = Math.max(1, Number(c[5]) || Math.abs(c[4] - c[1]) * 100 || 1);
              const bIdx = Math.max(0, Math.min(bins - 1, Math.floor(((c[2] + c[3] + c[4]) / 3 - lo) / Math.max(1e-9, stepP))));
              if (c[4] >= c[1]) { rows[bIdx].buyVol += vol; buyTotal += vol; } else { rows[bIdx].sellVol += vol; sellTotal += vol; }
              rows[bIdx].totalVol += vol; totalVolume += vol;
            }
            let maxVol = 1, pocIdx = 0;
            rows.forEach((bk, idx) => { if (bk.totalVol > maxVol) { maxVol = bk.totalVol; pocIdx = idx; } });
            let vaVol = rows[pocIdx].totalVol, vaLowIdx = pocIdx, vaHighIdx = pocIdx;
            while (vaVol < totalVolume * 0.7 && (vaLowIdx > 0 || vaHighIdx < bins - 1)) {
              const pv = vaLowIdx > 0 ? rows[vaLowIdx - 1].totalVol : -1;
              const nv = vaHighIdx < bins - 1 ? rows[vaHighIdx + 1].totalVol : -1;
              if (nv >= pv) { vaHighIdx++; vaVol += Math.max(0, nv); } else { vaLowIdx--; vaVol += Math.max(0, pv); }
            }
            return { rows, maxVol, totalVolume, buyTotal, sellTotal, pocPrice: rows[pocIdx].mid, pocIdx, vahPrice: rows[vaHighIdx].high, valPrice: rows[vaLowIdx].low, vaLowIdx, vaHighIdx };
          })();

          const yTop = this.priceToY(hi);
          const yBot = this.priceToY(lo);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
          ctx.fillRect(leftX, yTop, spanW, Math.max(4, yBot - yTop));
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1;
          ctx.strokeRect(leftX, yTop, spanW, Math.max(4, yBot - yTop));

          // Value Area shading (70%)
          const yVah = this.priceToY(prof.vahPrice);
          const yVal = this.priceToY(prof.valPrice);
          ctx.fillStyle = 'rgba(59, 130, 246, 0.13)';
          ctx.fillRect(leftX, yVah, spanW, Math.max(2, yVal - yVah));

          const maxBarW = Math.min(spanW * 0.72, 160);
          prof.rows.forEach((bk) => {
            const yHiB = this.priceToY(bk.high);
            const yLoB = this.priceToY(bk.low);
            const bh = Math.max(2, Math.abs(yLoB - yHiB) - 1);
            const wBuy = (bk.buyVol / prof.maxVol) * maxBarW;
            const wSell = (bk.sellVol / prof.maxVol) * maxBarW;
            const inVA = bk.idx >= prof.vaLowIdx && bk.idx <= prof.vaHighIdx;
            ctx.fillStyle = inVA ? 'rgba(16, 185, 129, 0.68)' : 'rgba(16, 185, 129, 0.34)';
            ctx.fillRect(leftX + 1, yHiB, wBuy, bh);
            ctx.fillStyle = inVA ? 'rgba(239, 68, 68, 0.68)' : 'rgba(239, 68, 68, 0.34)';
            ctx.fillRect(leftX + 1 + wBuy, yHiB, wSell, bh);
          });

          // VAH / VAL lines & labels
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1;
          for (const [lbl, vy, pxVal] of [['VAH', Math.round(yVah), prof.vahPrice], ['VAL', Math.round(yVal), prof.valPrice]]) {
            ctx.beginPath(); ctx.moveTo(leftX, vy); ctx.lineTo(leftX + spanW, vy); ctx.stroke();
            ctx.fillStyle = '#38bdf8'; ctx.font = '9px monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
            ctx.fillText(`${lbl} ${formatPrice(pxVal, this.symbol)}`, leftX + spanW - 4, vy - 1);
          }
          ctx.setLineDash([]);

          // Point of Control (POC) line & label
          const yPoc = Math.round(this.priceToY(prof.pocPrice));
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(leftX, yPoc); ctx.lineTo(leftX + spanW, yPoc); ctx.stroke();
          ctx.fillStyle = '#f59e0b';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`POC ${formatPrice(prof.pocPrice, this.symbol)}`, leftX + 4, yPoc - 2);

          // Summary header (Total Vol & Buy/Sell Delta %)
          const deltaNet = (prof.buyTotal || 0) - (prof.sellTotal || 0);
          const tot = Math.max(1, prof.totalVolume || 1);
          const deltaPct = ((deltaNet / tot) * 100).toFixed(1);
          ctx.fillStyle = deltaNet >= 0 ? '#34d399' : '#fb7185';
          ctx.font = 'bold 9.5px monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(`FRVP Δ ${deltaNet >= 0 ? '+' : ''}${deltaPct}%`, leftX + 4, yTop + 3);
        }

        ctx.restore();
      }

      renderSessions(ctx, candles, startIndex, endIndex, chartW, chartH, step) {
        let prevTag = null;
        for (let i = startIndex; i <= endIndex; i++) {
          const d = new Date(candles[i][0] * 1000);
          const hr = d.getUTCHours();
          let fill = null;
          let tag = null;
          if (hr >= 12 && hr < 21) { fill = 'rgba(245, 158, 11, 0.045)'; tag = 'NY'; }
          else if (hr >= 7 && hr < 16) { fill = 'rgba(168, 85, 247, 0.045)'; tag = 'LDN'; }
          else if (hr >= 0 && hr < 8) { fill = 'rgba(14, 165, 233, 0.045)'; tag = 'ASIA'; }

          const xLeft = Math.round(chartW - (endIndex - i + 1) * step);
          const wBar = Math.max(1, Math.ceil(step));
          if (fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(xLeft, 0, wBar, chartH);
            if (tag !== prevTag && step >= 2) {
              ctx.font = 'bold 9px monospace';
              ctx.fillStyle = tag === 'NY' ? 'rgba(245, 158, 11, 0.6)' : (tag === 'LDN' ? 'rgba(168, 85, 247, 0.6)' : 'rgba(56, 189, 248, 0.6)');
              ctx.textAlign = 'left';
              ctx.fillText(tag, xLeft + 3, 28);
            }
          }
          prevTag = tag;
        }
      }

      renderSubPanes(ctx, candles, startIndex, endIndex, chartW, step, totalW) {
        const cfg = this.indConfig || {};
        const axisX = totalW - this.priceScaleWidth;
        this._subPaneButtons = [];
        this.subPanes.forEach((pane, paneIdx) => {
          const top = pane.top;
          const ph = pane.height;
          const isBorderHovered = (this.draggingSubPane && this.draggingSubPane.key === pane.key) || Math.abs(this.mouseY - top) <= 5;

          ctx.strokeStyle = isBorderHovered ? 'rgba(56, 189, 248, 0.75)' : '#1f2430';
          ctx.lineWidth = isBorderHovered ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(0, top);
          ctx.lineTo(totalW, top);
          ctx.stroke();

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, top, axisX, ph);
          ctx.clip();

          const valToY = (val, vMin, vMax) => {
            const span = (vMax - vMin) || 1;
            const innerH = Math.max(12, ph - 18);
            return (top + ph - 6) - ((val - vMin) / span) * innerH;
          };

          const drawPaneSeries = (arr, vMin, vMax, color, width = 1.4) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            let started = false;
            for (let i = startIndex; i <= endIndex; i++) {
              const v = arr[i];
              if (v !== null && v !== undefined && !isNaN(v)) {
                const x = chartW - (endIndex - i + 0.5) * step;
                const y = valToY(v, vMin, vMax);
                if (!started) { ctx.moveTo(x, y); started = true; }
                else ctx.lineTo(x, y);
              }
            }
            ctx.stroke();
          };

          let labelText = '';
          let labelColor = '#94a3b8';
          let rightTopVal = '', rightBotVal = '', curVal = null, curBadgeColor = '#38bdf8';

          const calcIndOnIndSeries = (series, maType = 'ema', maLen = 9) => {
            const n = Math.max(2, Math.round(Number(maLen) || 9));
            if (maType === 'ema' && typeof calcEMAFromValues === 'function') return calcEMAFromValues(series, n);
            const out = new Array(series.length).fill(null);
            for (let idx = 0; idx < series.length; idx++) {
              if (series[idx] === null || !Number.isFinite(series[idx])) continue;
              if (maType === 'wma') {
                let num = 0, den = 0, ok = true;
                for (let j = 0; j < n; j++) {
                  const v = idx - n + 1 + j >= 0 ? series[idx - n + 1 + j] : null;
                  if (v === null || !Number.isFinite(v)) { ok = false; break; }
                  num += v * (j + 1); den += (j + 1);
                }
                if (ok && den > 0) out[idx] = num / den;
              } else {
                let s = 0, cnt = 0;
                for (let j = Math.max(0, idx - n + 1); j <= idx; j++) {
                  if (series[j] !== null && Number.isFinite(series[j])) { s += series[j]; cnt++; }
                }
                if (cnt >= Math.min(n, idx + 1) && cnt > 0) out[idx] = s / cnt;
              }
            }
            return out;
          };
          const maybeDrawIndOnInd = (srcKey, baseSeries, vMin, vMax) => {
            if (!this.indicators.indOnInd || !Array.isArray(baseSeries)) return '';
            const targetSrc = (cfg.indOnIndSrc || 'rsi').toLowerCase();
            if (targetSrc !== srcKey) return '';
            const maType = (cfg.indOnIndMa || 'ema').toLowerCase();
            const maLen = Math.max(2, Math.min(100, parseInt(cfg.indOnIndLen, 10) || 9));
            const maVals = calcIndOnIndSeries(baseSeries, maType, maLen);
            drawPaneSeries(maVals, vMin, vMax, '#f59e0b', 1.4);
            return ` + ${maType.toUpperCase()}(${maLen})`;
          };

          if (pane.key === 'rsi' && typeof calcRSI === 'function') {
            const p = cfg.rsiPeriod || 14;
            const rsi = calcRSI(candles, p);
            const y70 = Math.round(valToY(70, 0, 100));
            const y30 = Math.round(valToY(30, 0, 100));
            ctx.fillStyle = 'rgba(148, 163, 184, 0.04)';
            ctx.fillRect(0, y70, chartW, Math.max(1, y30 - y70));
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(242, 54, 69, 0.35)';
            ctx.beginPath(); ctx.moveTo(0, y70); ctx.lineTo(chartW, y70); ctx.stroke();
            ctx.strokeStyle = 'rgba(8, 153, 129, 0.35)';
            ctx.beginPath(); ctx.moveTo(0, y30); ctx.lineTo(chartW, y30); ctx.stroke();
            ctx.setLineDash([]);

            drawPaneSeries(rsi, 0, 100, '#ec4899', 1.5);
            const indTag = maybeDrawIndOnInd('rsi', rsi, 0, 100);
            curVal = rsi[endIndex];
            labelText = `RSI(${p})${indTag}  ${curVal !== null ? curVal.toFixed(2) : '--'}`;
            labelColor = '#ec4899';
            curBadgeColor = '#be185d';
            rightTopVal = '70.0';
            rightBotVal = '30.0';
          } else if (pane.key === 'macd' && typeof calcMACD === 'function') {
            const f = cfg.macdFast || 12, s = cfg.macdSlow || 26, sig = cfg.macdSignal || 9;
            const res = calcMACD(candles, f, s, sig);
            let maxAbs = 1e-6;
            for (let i = startIndex; i <= endIndex; i++) {
              if (res.macd[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(res.macd[i]));
              if (res.signal[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(res.signal[i]));
              if (res.hist[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(res.hist[i]));
            }
            const y0 = Math.round(valToY(0, -maxAbs, maxAbs));
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
            ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(chartW, y0); ctx.stroke();
            ctx.setLineDash([]);

            const bw = Math.max(1, Math.round(Math.max(1, this.candleWidth * 0.65)));
            for (let i = startIndex; i <= endIndex; i++) {
              const hv = res.hist[i];
              if (hv === null || isNaN(hv)) continue;
              const bx = Math.round(chartW - (endIndex - i + 0.5) * step - bw / 2);
              const by = valToY(hv, -maxAbs, maxAbs);
              ctx.fillStyle = hv >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)';
              ctx.fillRect(bx, Math.min(by, y0), bw, Math.max(1, Math.abs(by - y0)));
            }
            drawPaneSeries(res.macd, -maxAbs, maxAbs, '#38bdf8', 1.4);
            drawPaneSeries(res.signal, -maxAbs, maxAbs, '#f59e0b', 1.2);
            const indTag = maybeDrawIndOnInd('macd', res.macd, -maxAbs, maxAbs);
            const mLast = res.macd[endIndex], sLast = res.signal[endIndex], hLast = res.hist[endIndex];
            curVal = mLast;
            labelText = `MACD(${f},${s},${sig})${indTag}  ${mLast !== null ? mLast.toFixed(2) : '--'} / ${sLast !== null ? sLast.toFixed(2) : '--'} / ${hLast !== null ? hLast.toFixed(2) : '--'}`;
            labelColor = '#38bdf8';
            curBadgeColor = '#0284c7';
            rightTopVal = maxAbs.toFixed(2);
            rightBotVal = (-maxAbs).toFixed(2);
          } else if (pane.key === 'stochRsi' && typeof calcStochRSI === 'function') {
            const p = cfg.stochRsiPeriod || 14;
            const sr = calcStochRSI(candles, p, 3, 3);
            const y80 = Math.round(valToY(80, 0, 100));
            const y20 = Math.round(valToY(20, 0, 100));
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(242, 54, 69, 0.35)';
            ctx.beginPath(); ctx.moveTo(0, y80); ctx.lineTo(chartW, y80); ctx.stroke();
            ctx.strokeStyle = 'rgba(8, 153, 129, 0.35)';
            ctx.beginPath(); ctx.moveTo(0, y20); ctx.lineTo(chartW, y20); ctx.stroke();
            ctx.setLineDash([]);

            drawPaneSeries(sr.k, 0, 100, '#38bdf8', 1.4);
            drawPaneSeries(sr.d, 0, 100, '#f97316', 1.2);
            const kv = sr.k[endIndex], dv = sr.d[endIndex];
            curVal = kv;
            labelText = `StochRSI(${p})  K:${kv !== null ? kv.toFixed(1) : '--'} D:${dv !== null ? dv.toFixed(1) : '--'}`;
            labelColor = '#f97316';
            curBadgeColor = '#ea580c';
            rightTopVal = '80.0';
            rightBotVal = '20.0';
          } else if (pane.key === 'atr' && typeof calcATR === 'function') {
            const p = cfg.atrPeriod || 14;
            const atr = calcATR(candles, p);
            let aMin = Infinity, aMax = -Infinity;
            for (let i = startIndex; i <= endIndex; i++) {
              if (atr[i] !== null) {
                if (atr[i] < aMin) aMin = atr[i];
                if (atr[i] > aMax) aMax = atr[i];
              }
            }
            if (aMin === Infinity) { aMin = 0; aMax = 1; }
            const pad = (aMax - aMin) * 0.1 || aMax * 0.1 || 1;
            drawPaneSeries(atr, Math.max(0, aMin - pad), aMax + pad, '#a3e635', 1.5);
            const indTag = maybeDrawIndOnInd('atr', atr, Math.max(0, aMin - pad), aMax + pad);
            curVal = atr[endIndex];
            labelText = `ATR(${p})${indTag}  ${curVal !== null ? formatPrice(curVal, this.symbol) : '--'}`;
            labelColor = '#a3e635';
            curBadgeColor = '#4d7c0f';
            rightTopVal = formatPrice(aMax, this.symbol);
            rightBotVal = formatPrice(aMin, this.symbol);
          } else if (pane.key === 'stoch' && typeof calcStoch === 'function') {
            const st = calcStoch(candles, 14, 3, 3);
            drawPaneSeries(st.k, 0, 100, '#38bdf8', 1.4);
            drawPaneSeries(st.d, 0, 100, '#f59e0b', 1.2);
            const indTag = maybeDrawIndOnInd('stoch', st.k, 0, 100);
            curVal = st.k[endIndex];
            labelText = `Stoch(14,3,3)${indTag}  K:${curVal !== null ? curVal.toFixed(1) : '--'}`;
            labelColor = '#38bdf8'; curBadgeColor = '#0284c7'; rightTopVal = '80'; rightBotVal = '20';
          } else if (pane.key === 'cci' && typeof calcCCI === 'function') {
            const cci = calcCCI(candles, 20);
            let mn = -200, mx = 200;
            for (let i = startIndex; i <= endIndex; i++) if (cci[i] !== null) { mn = Math.min(mn, cci[i]); mx = Math.max(mx, cci[i]); }
            drawPaneSeries(cci, mn, mx, '#eab308', 1.4);
            const indTag = maybeDrawIndOnInd('cci', cci, mn, mx);
            curVal = cci[endIndex];
            labelText = `CCI(20)${indTag}  ${curVal !== null ? curVal.toFixed(1) : '--'}`;
            labelColor = '#eab308'; curBadgeColor = '#a16207'; rightTopVal = '+100'; rightBotVal = '-100';
          } else if (pane.key === 'willr' && typeof calcWilliamsR === 'function') {
            const wr = calcWilliamsR(candles, 14);
            drawPaneSeries(wr, -100, 0, '#c084fc', 1.4);
            curVal = wr[endIndex];
            labelText = `Williams %R(14)  ${curVal !== null ? curVal.toFixed(1) : '--'}`;
            labelColor = '#c084fc'; curBadgeColor = '#7e22ce'; rightTopVal = '-20'; rightBotVal = '-80';
          } else if (pane.key === 'adx' && typeof calcADX === 'function') {
            const adx = calcADX(candles, 14);
            drawPaneSeries(adx.adx, 0, 65, '#f43f5e', 1.5);
            drawPaneSeries(adx.pdi, 0, 65, '#10b981', 1.1);
            drawPaneSeries(adx.mdi, 0, 65, '#f97316', 1.1);
            const indTag = maybeDrawIndOnInd('adx', adx.adx, 0, 65);
            curVal = adx.adx[endIndex];
            labelText = `ADX(14)${indTag}  ${curVal !== null ? curVal.toFixed(1) : '--'}`;
            labelColor = '#f43f5e'; curBadgeColor = '#be123c'; rightTopVal = '50'; rightBotVal = '20';
          } else if (pane.key === 'obv' && typeof calcOBV === 'function') {
            const obv = calcOBV(candles);
            let mn = Infinity, mx = -Infinity;
            for (let i = startIndex; i <= endIndex; i++) { mn = Math.min(mn, obv[i]); mx = Math.max(mx, obv[i]); }
            drawPaneSeries(obv, mn, mx, '#2dd4bf', 1.5);
            const indTag = maybeDrawIndOnInd('obv', obv, mn, mx);
            curVal = obv[endIndex];
            labelText = `OBV${indTag}  ${curVal !== null ? (curVal / 1e3).toFixed(1) + 'K' : '--'}`;
            labelColor = '#2dd4bf'; curBadgeColor = '#0f766e'; rightTopVal = (mx / 1e3).toFixed(0) + 'K'; rightBotVal = (mn / 1e3).toFixed(0) + 'K';
          } else if (pane.key === 'finPane') {
            const symKey = String(this.symbol || '').toUpperCase();
            this._finPaneCache = this._finPaneCache || {};
            const cachedFin = this._finPaneCache[symKey];
            if (!cachedFin && symKey && !this._finPaneFetching?.[symKey]) {
              this._finPaneFetching = this._finPaneFetching || {};
              this._finPaneFetching[symKey] = true;
              fetch('/api/fundamentals?symbol=' + encodeURIComponent(symKey))
                .then(r => r.ok ? r.json() : null)
                .then(fd => {
                  if (fd && fd.ok) {
                    this._finPaneCache[symKey] = fd;
                    this._baseKey = null;
                    this.render();
                  }
                })
                .catch(() => {});
            }
            const incRows = cachedFin?.statements?.quarterly?.income?.length
              ? cachedFin.statements.quarterly.income
              : (cachedFin?.statements?.annual?.income || []);
            const epsPts = incRows.map(r => r.eps).filter(v => Number.isFinite(Number(v))).map(Number);
            if (epsPts.length >= 2) {
              const epsArr = candles.map((_, idx) => epsPts[Math.min(epsPts.length - 1, Math.floor((idx / Math.max(1, candles.length)) * epsPts.length))]);
              let mn = Math.min(...epsPts), mx = Math.max(...epsPts);
              if (mn === mx) { mn -= 1; mx += 1; }
              drawPaneSeries(epsArr, mn, mx, '#f59e0b', 1.6);
              curVal = epsPts[epsPts.length - 1];
              labelText = `Financials EPS  ${curVal.toFixed(2)}`;
              labelColor = '#f59e0b'; curBadgeColor = '#b45309'; rightTopVal = mx.toFixed(2); rightBotVal = mn.toFixed(2);
            } else {
              labelText = cachedFin ? `Financials EPS: ${cachedFin.eps || '--'}` : 'Financials EPS (Loading real filings...)';
              labelColor = '#f59e0b'; curBadgeColor = '#b45309';
            }
          } else if (pane.key === 'cmf' && typeof calcCMF === 'function') {
            const cmf = calcCMF(candles, 20);
            drawPaneSeries(cmf, -0.6, 0.6, '#4ade80', 1.5);
            curVal = cmf[endIndex];
            labelText = `CMF(20)  ${curVal !== null ? curVal.toFixed(3) : '--'}`;
            labelColor = '#4ade80'; curBadgeColor = '#15803d'; rightTopVal = '+0.5'; rightBotVal = '-0.5';
          } else if (pane.key.startsWith('pro:') && typeof window.renderProSubPane === 'function') {
            const out = window.renderProSubPane(pane.key.slice(4), this, ctx, candles, startIndex, endIndex, chartW, step, top, ph, valToY, drawPaneSeries);
            if (out) {
              labelText = out.labelText || '';
              labelColor = out.labelColor || '#38bdf8';
              curBadgeColor = out.badgeColor || '#0284c7';
              curVal = out.curVal;
              rightTopVal = out.rightTop || '';
              rightBotVal = out.rightBot || '';
            }
          } else if (pane.key === 'pineSub' && this.customPlot) {
            const cp = this.customPlot;
            let minV = Infinity, maxV = -Infinity;
            (cp.plots || []).forEach(plt => {
              for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, plt.series.length - 1); i++) {
                const v = plt.series[i];
                if (Number.isFinite(v)) { if (v < minV) minV = v; if (v > maxV) maxV = v; }
              }
            });
            (cp.hlines || []).forEach(hl => {
              if (Number.isFinite(hl.price)) { if (hl.price < minV) minV = hl.price; if (hl.price > maxV) maxV = hl.price; }
            });
            if (!Number.isFinite(minV) || !Number.isFinite(maxV)) { minV = 0; maxV = 100; }
            if (minV === maxV) { minV -= 1; maxV += 1; }
            const pad = (maxV - minV) * 0.12;
            const loV = minV - pad, hiV = maxV + pad;

            if (Array.isArray(cp.bgcolors)) {
              for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, cp.bgcolors.length - 1); i++) {
                if (!cp.bgcolors[i]) continue;
                const bx = chartW - (endIndex - i + 0.5) * step - step / 2;
                ctx.fillStyle = cp.bgcolors[i];
                ctx.fillRect(bx, top, step, ph);
              }
            }

            (cp.fills || []).forEach(fl => {
              if (Number.isFinite(fl.hline1Price) && Number.isFinite(fl.hline2Price)) {
                const y1 = valToY(fl.hline1Price, loV, hiV), y2 = valToY(fl.hline2Price, loV, hiV);
                ctx.fillStyle = fl.color || 'rgba(56, 189, 248, 0.12)';
                ctx.fillRect(0, Math.min(y1, y2), chartW, Math.abs(y2 - y1));
              }
            });

            (cp.hlines || []).forEach(hl => {
              const hy = valToY(hl.price, loV, hiV);
              ctx.setLineDash(hl.linestyle === 'solid' ? [] : [4, 4]);
              ctx.strokeStyle = hl.color || '#94a3b8';
              ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(chartW, hy); ctx.stroke();
              ctx.setLineDash([]);
            });

            (cp.plots || []).forEach(plt => {
              if (!plt.series) return;
              const style = plt.style || 'line';
              if (style === 'histogram' || style === 'columns') {
                const y0 = valToY(Math.max(loV, Math.min(hiV, 0)), loV, hiV);
                const bw = Math.max(1, Math.round(Math.max(1, this.candleWidth * 0.65)));
                for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, plt.series.length - 1); i++) {
                  const v = plt.series[i];
                  if (!Number.isFinite(v)) continue;
                  const bx = Math.round(chartW - (endIndex - i + 0.5) * step - bw / 2);
                  const by = valToY(v, loV, hiV);
                  ctx.fillStyle = (plt.colors && plt.colors[i]) || plt.color || '#38bdf8';
                  ctx.fillRect(bx, Math.min(by, y0), bw, Math.max(1, Math.abs(by - y0)));
                }
              } else {
                drawPaneSeries(plt.series, loV, hiV, plt.color || '#38bdf8', plt.lineWidth || 1.5);
              }
            });

            const firstPlt = (cp.plots || [])[0];
            curVal = firstPlt ? firstPlt.series[endIndex] : null;
            labelText = `${cp.title || 'Custom Indicator'}${Number.isFinite(curVal) ? '  ' + curVal.toFixed(2) : ''}`;
            labelColor = (firstPlt && firstPlt.color) || '#38bdf8';
            curBadgeColor = '#0284c7';
            rightTopVal = maxV >= 100 ? maxV.toFixed(1) : maxV.toFixed(2);
            rightBotVal = minV >= 100 ? minV.toFixed(1) : minV.toFixed(2);
          }

          if (labelText) {
            ctx.font = 'bold 10px monospace';
            ctx.fillStyle = labelColor;
            ctx.textAlign = 'left';
            ctx.fillText(labelText, 8, top + 13);
          }
          ctx.restore();

          // Right scale guides inside sub-pane
          ctx.font = '10px monospace';
          ctx.fillStyle = '#6b7280';
          ctx.textAlign = 'left';
          if (rightTopVal) ctx.fillText(rightTopVal, axisX + 6, top + 14);
          if (rightBotVal) ctx.fillText(rightBotVal, axisX + 6, top + ph - 5);
          if (curVal !== null && curVal !== undefined && !isNaN(curVal)) {
            const cy = Math.max(top + 9, Math.min(top + ph - 9, Math.round(top + ph / 2)));
            ctx.fillStyle = curBadgeColor;
            ctx.fillRect(axisX, cy - 8, this.priceScaleWidth, 16);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 10px monospace';
            ctx.fillText(curVal >= 100 ? curVal.toFixed(1) : curVal.toFixed(2), axisX + 5, cy + 3.5);
          }

          // Top-right pane reorder & close controls (↑ ↓ ✕)
          const btnW = 15, btnH = 14, btnGap = 3;
          const btns = [];
          if (paneIdx > 0) btns.push({ action: 'up', label: '↑', col: '#94a3b8' });
          if (paneIdx < this.subPanes.length - 1) btns.push({ action: 'down', label: '↓', col: '#94a3b8' });
          btns.push({ action: 'close', label: '✕', col: '#f87171' });
          let bx = axisX - 6 - btnW;
          const by = top + 3;
          for (let bi = btns.length - 1; bi >= 0; bi--) {
            const b = btns[bi];
            const isHot = this.mouseX >= bx && this.mouseX <= bx + btnW && this.mouseY >= by && this.mouseY <= by + btnH;
            ctx.save();
            ctx.fillStyle = isHot ? 'rgba(30, 41, 59, 0.95)' : 'rgba(15, 23, 42, 0.72)';
            ctx.strokeStyle = isHot ? '#38bdf8' : '#334155';
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, btnW, btnH);
            ctx.strokeRect(bx, by, btnW, btnH);
            ctx.fillStyle = b.col;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(b.label, bx + btnW / 2, by + btnH / 2 + 0.5);
            ctx.restore();
            this._subPaneButtons.push({ key: pane.key, action: b.action, x1: bx, y1: by, x2: bx + btnW, y2: by + btnH });
            bx -= (btnW + btnGap);
          }
        });
      }

      drawSeries(arr, startIndex, endIndex, chartW, step, color, width) {
        const ctx = this.ctx;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        let started = false;

        const visibleBars = endIndex - startIndex + 1;
        if (step >= 1.0) {
          for (let i = startIndex; i <= endIndex; i++) {
            const v = arr[i];
            if (v !== null && v !== undefined && !isNaN(v)) {
              const x = chartW - (endIndex - i + 0.5) * step;
              const y = this.priceToY(v);
              if (!started) { ctx.moveTo(x, y); started = true; }
              else { ctx.lineTo(x, y); }
            }
          }
        } else {
          for (let px = 0; px < chartW; px += 2) {
            const idx = Math.round(startIndex + (px / chartW) * visibleBars);
            const v = (idx >= 0 && idx < arr.length) ? arr[idx] : null;
            if (v !== null && v !== undefined && !isNaN(v)) {
              const y = this.priceToY(v);
              if (!started) { ctx.moveTo(px, y); started = true; }
              else { ctx.lineTo(px, y); }
            }
          }
        }
        ctx.stroke();
      }

      updateLegend(c) {
        if (this.legendEl) {
          this.legendEl.style.display = (this.indicators.ohlc !== false) ? 'inline-flex' : 'none';
        }
        if (this.legend && this.legend.vWrap) {
          this.legend.vWrap.style.display = this.indicators.volume ? 'inline-flex' : 'none';
        }
        this.updateHeaderSymbol(this.symbol);
        if (!c || this.indicators.ohlc === false) return;

        // If candle is a synthetic flat settlement tick (O=H=L=C), prefer the latest real traded candle for default legend
        if (!this.hoverCandle && c && Math.abs(c[2] - c[3]) < 0.0001 && this.candles && this.candles.length > 1) {
          for (let k = this.candles.length - 1; k >= 0; k--) {
            if (Math.abs(this.candles[k][2] - this.candles[k][3]) >= 0.0001) {
              c = this.candles[k];
              break;
            }
          }
        }

        // Find previous candle for accurate TradingView-style price change
        let prevC = null;
        if (this.candles && this.candles.length > 1) {
          const idx = this.candles.indexOf(c);
          if (idx > 0) prevC = this.candles[idx - 1];
          else if (idx === -1) prevC = this.candles[this.candles.length - 2];
        }
        const basePrice = (prevC && prevC[4]) ? prevC[4] : (c[1] || 1);
        const diff = c[4] - basePrice;
        const pct = basePrice ? (diff / basePrice) * 100 : 0;
        const diffDec = Math.abs(c[1]) < 10 ? (Math.abs(c[1]) < 0.01 ? 6 : 4) : 2;

        // TradingView style: all OHLC values share the candle color (green if close >= open, red if close < open)
        const isUp = (c[4] >= c[1]);
        const candleClass = isUp ? 'leg-val legend-up' : 'leg-val legend-down';
        const chgClass = diff >= 0 ? 'leg-val legend-up' : 'leg-val legend-down';

        this.legend.o.innerText = formatPrice(c[1], this.symbol);
        this.legend.o.className = candleClass;
        this.legend.h.innerText = formatPrice(c[2], this.symbol);
        this.legend.h.className = candleClass;
        this.legend.l.innerText = formatPrice(c[3], this.symbol);
        this.legend.l.className = candleClass;
        this.legend.c.innerText = formatPrice(c[4], this.symbol);
        this.legend.c.className = candleClass;
        if (this.legend.v) {
          this.legend.v.innerText = (c[5] || 0).toLocaleString();
          this.legend.v.className = 'leg-val';
        }
        if (this.legend.chg) {
          this.legend.chg.innerText = `${diff >= 0 ? '+' : ''}${diff.toFixed(diffDec)} (${diff >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
          this.legend.chg.className = chgClass;
        }
      }
    }
