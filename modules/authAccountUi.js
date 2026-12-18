    // ========================================================
    // FEATURE #12: GOOGLE AUTH & FREE/PRO ACCOUNT CONTROLLER
    // ========================================================
    const CP_GOOGLE_CLIENT_ID = '899570983144-h2609thm9rc25hp7jfhil3skm75lra0a.apps.googleusercontent.com';
    const AUTH_TOKEN_KEY = 'chartphisher_auth_token';
    const AUTH_USER_KEY = 'chartphisher_auth_user';
    let currentAuthToken = localStorage.getItem(AUTH_TOKEN_KEY) || '';
    let currentAuthUser = null;
    try {
      const rawUser = localStorage.getItem(AUTH_USER_KEY);
      if (rawUser) currentAuthUser = JSON.parse(rawUser);
    } catch (e) {}
    let googleGsiInitialized = false;
    let paymentConfigState = {
      mode: 'manual_upi',
      upiId: '7764862715@ibl',
      payeeName: 'ChartPhisher Pro',
      bankLabel: 'India Post Payment Bank - 1007',
      qrUrl: '/upi-qr.png'
    };
    let manualUpiForceVisible = false;

    function syncManualUpiBoxUI() {
      const box = document.getElementById('manualUpiPayBox');
      if (!box) return;
      const isPro = isProUnlocked();
      const show = paymentConfigState.mode === 'manual_upi' && (!isPro || manualUpiForceVisible);
      box.style.display = show ? 'block' : 'none';
      const isAnnual = document.getElementById('proBillingSelect')?.value === '199900';
      const amtNum = isAnnual ? 1999 : 499;
      const amtLabel = isAnnual ? '₹1,999' : '₹499';
      const planLabel = isAnnual ? 'Pro Annual · ₹1,999' : 'Pro Monthly · ₹499';
      const pill = document.getElementById('manualUpiPlanPill');
      if (pill) pill.textContent = planLabel;
      const amtTxt = document.getElementById('manualUpiAmountText');
      if (amtTxt) amtTxt.textContent = amtLabel;
      const idEl = document.getElementById('manualUpiIdText');
      if (idEl) idEl.textContent = paymentConfigState.upiId;
      const upiLink = document.getElementById('btnOpenUpiIntent');
      if (upiLink) {
        upiLink.href = `upi://pay?pa=${encodeURIComponent(paymentConfigState.upiId)}&pn=${encodeURIComponent(paymentConfigState.payeeName)}&am=${amtNum}&cu=INR&tn=${encodeURIComponent('ChartPhisher Pro')}`;
      }
      const waLink = document.getElementById('btnSendWhatsappProof');
      if (waLink) {
        const emailPart = (currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : 'Not signed in yet';
        const waMsg = [
          `Hi, I paid ${amtLabel} for ChartPhisher Pro (${isAnnual ? 'Annual' : 'Monthly'}).`,
          `Account Email: ${emailPart}`,
          `Sending payment screenshot below.`
        ].join('\n');
        waLink.href = `https://wa.me/917764862715?text=${encodeURIComponent(waMsg)}`;
      }
    }

    function parseGoogleJwtPayload(token) {
      try {
        const parts = String(token || '').split('.');
        if (parts.length < 2) return null;
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = decodeURIComponent(atob(b64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        return JSON.parse(json);
      } catch (e) { return null; }
    }

    function persistAuthState(token, user) {
      if (token) {
        currentAuthToken = token;
        try { localStorage.setItem(AUTH_TOKEN_KEY, token); } catch (e) {}
      }
      if (user) {
        currentAuthUser = user;
        try {
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
          if (user.plan !== 'pro') localStorage.removeItem('cp_pro_paid_v1');
        } catch (e) {}
      }
    }

    function isProUnlocked() {
      return Boolean(
        typeof currentAuthUser !== 'undefined' &&
        currentAuthUser &&
        currentAuthUser.email &&
        currentAuthUser.plan === 'pro' &&
        typeof currentAuthToken !== 'undefined' &&
        currentAuthToken
      );
    }
    window.isProUnlocked = isProUnlocked;

    const PRO_FEATURE_LOCK_SPECS = [
      { sel: '#btnToggleQuickTrade', label: 'MT5 Quick Buy/Sell Panel' },
      { sel: '#btnOpenBacktest', label: 'Strategy Backtester' },
      { sel: '#btnReplayToggle', label: 'Bar Replay Simulator' },
      { sel: '#btnOpenPine', label: 'Pine Script Studio' },
      { sel: '#btnFooterOptions', label: 'Live Option Chain & Payoff' },
      { sel: '#btnToolOpenOptions', label: 'Live Option Chain & Payoff' },
      { sel: '#btnCopyShareChartLink', label: 'Shareable Chart Link' },
      { sel: '#btnToggleWebhookPanel', label: 'Email / Push / Webhook Alerts' }
    ];
    function syncProFeatureLocks() {
      const unlocked = isProUnlocked();
      PRO_FEATURE_LOCK_SPECS.forEach(({ sel, label }) => {
        const el = document.querySelector(sel);
        if (!el) return;
        el.classList.toggle('cp-is-locked', !unlocked);
        if (!unlocked && !el.dataset.baseTitle) el.dataset.baseTitle = el.getAttribute('title') || label;
        if (el.dataset.baseTitle) {
          el.setAttribute('title', unlocked ? el.dataset.baseTitle : `${el.dataset.baseTitle} (Pro Required)`);
        }
      });
      document.querySelectorAll('#layoutMenu .tv-layout-row[data-layout]').forEach(row => {
        const n = parseInt(row.dataset.layout, 10) || 1;
        if (n > 2) row.classList.toggle('cp-is-locked', !unlocked);
      });
    }
    if (!window.__cpProLockGuardInstalled) {
      window.__cpProLockGuardInstalled = true;
      document.addEventListener('click', (e) => {
        if (isProUnlocked()) return;
        let hitLabel = null;
        for (const spec of PRO_FEATURE_LOCK_SPECS) {
          if (e.target.closest && e.target.closest(spec.sel)) {
            hitLabel = spec.label;
            break;
          }
        }
        if (!hitLabel && e.target.closest) {
          const layRow = e.target.closest('#layoutMenu .tv-layout-row[data-layout]');
          if (layRow && (parseInt(layRow.dataset.layout, 10) || 1) > 2) {
            hitLabel = '3–16 Chart Multi-Grid Layouts';
          }
        }
        if (hitLabel) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof showBrokerToast === 'function') showBrokerToast(`🔒 ${hitLabel} requires ChartPhisher Pro`);
          if (typeof openAuthModal === 'function') openAuthModal();
          else document.getElementById('btnOpenAuthModal')?.click();
          setTimeout(() => document.getElementById('planCardPro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
        }
      }, true);
    }

    function updateAuthUI() {
      const pill = document.getElementById('btnOpenAuthModal');
      const pillContent = document.getElementById('authPillContent');
      const outView = document.getElementById('authLoggedOutView');
      const inView = document.getElementById('authLoggedInView');
      const freeBtn = document.getElementById('btnActivateFreePlan');
      const proBtn = document.getElementById('btnActivateProPlan');
      const cardFree = document.getElementById('planCardFree');
      const cardPro = document.getElementById('planCardPro');
      const isPro = isProUnlocked();

      if (pill) pill.classList.toggle('is-pro', isPro);

      if (currentAuthUser) {
        if (pill) {
          pill.classList.add('is-signed-in');
          pill.title = `${currentAuthUser.name || 'Account'}${currentAuthUser.email ? ' (' + currentAuthUser.email + ')' : ''}`;
        }
        const picUrl = (currentAuthUser.picture && /^https?:\/\//i.test(String(currentAuthUser.picture))) ? String(currentAuthUser.picture) : '';
        if (pillContent) {
          const initials = (currentAuthUser.name || currentAuthUser.email || 'U').slice(0, 1).toUpperCase();
          pillContent.innerHTML = '';
          if (picUrl) {
            const img = document.createElement('img');
            img.src = picUrl;
            img.referrerPolicy = 'no-referrer';
            img.className = 'cp-auth-avatar';
            img.alt = 'Avatar';
            img.addEventListener('error', () => {
              const s = document.createElement('span');
              s.className = 'cp-auth-avatar';
              s.textContent = initials;
              img.replaceWith(s);
            });
            pillContent.appendChild(img);
          } else {
            const s = document.createElement('span');
            s.className = 'cp-auth-avatar';
            s.textContent = initials;
            pillContent.appendChild(s);
          }
        }
        if (outView) outView.style.display = 'none';
        if (inView) inView.style.display = 'block';
        const avWrap = document.getElementById('authProfileAvatarWrap');
        if (avWrap) {
          const avInitial = (currentAuthUser.name || 'U').slice(0, 1).toUpperCase();
          avWrap.innerHTML = '';
          if (picUrl) {
            const img = document.createElement('img');
            img.src = picUrl;
            img.referrerPolicy = 'no-referrer';
            img.style.cssText = 'width:100%;height:100%;object-fit:cover;';
            img.alt = 'Avatar';
            img.addEventListener('error', () => { avWrap.textContent = avInitial; });
            avWrap.appendChild(img);
          } else {
            avWrap.textContent = avInitial;
          }
        }
        const pName = document.getElementById('authProfileName');
        const pEmail = document.getElementById('authProfileEmail');
        const pBadge = document.getElementById('authProfilePlanBadge');
        if (pName) pName.textContent = currentAuthUser.name || 'Trader';
        if (pEmail) pEmail.textContent = currentAuthUser.email || '';
        if (pBadge) {
          pBadge.style.display = isPro ? 'inline-block' : 'none';
          pBadge.textContent = isPro ? 'PRO' : '';
          pBadge.className = 'cp-plan-badge ' + (isPro ? 'pro' : '');
        }
        if (cardFree) cardFree.classList.toggle('is-current', !isPro);
        if (cardPro) cardPro.classList.toggle('is-current', isPro);
        if (freeBtn) freeBtn.textContent = !isPro ? '✓ Active Standard Plan' : 'Switch to Free';
        const selAmt = document.getElementById('proBillingSelect')?.value === '199900' ? '₹1,999' : '₹499';
        if (proBtn) proBtn.textContent = isPro ? '✓ Active Pro Plan' : (paymentConfigState.mode === 'manual_upi' ? `Pay ${selAmt} via UPI QR` : `Pay ${selAmt} & Unlock Pro`);
      } else {
        if (pill) pill.classList.remove('is-signed-in');
        if (pillContent) pillContent.textContent = 'Sign In';
        if (outView) outView.style.display = 'block';
        if (inView) inView.style.display = 'none';
        if (cardFree) cardFree.classList.toggle('is-current', !isPro);
        if (cardPro) cardPro.classList.toggle('is-current', isPro);
        if (freeBtn) freeBtn.textContent = isPro ? 'Switch to Free' : '✓ Active Standard Plan';
        const selAmt = document.getElementById('proBillingSelect')?.value === '199900' ? '₹1,999' : '₹499';
        if (proBtn) proBtn.textContent = isPro ? '✓ Active Pro Plan' : (paymentConfigState.mode === 'manual_upi' ? `Pay ${selAmt} via UPI QR` : `Pay ${selAmt} & Unlock Pro`);
      }
      syncManualUpiBoxUI();
      syncProFeatureLocks();
      updateToolsLiveStats();
      updateCompareTopbarBadge();
      if (typeof window.refreshAlertCapabilities === 'function') window.refreshAlertCapabilities();
      if (typeof window.refreshServerAlerts === 'function') window.refreshServerAlerts();
    }

    async function handleGoogleCredentialResponse(response) {
      if (!response || !response.credential) return;
      try {
        let data = null;
        try {
          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential })
          });
          data = await res.json();
        } catch (netErr) { data = null; }

        if (data && data.ok && data.user) {
          persistAuthState(data.token, data.user);
          applySyncedUserData(data.user);
        } else {
          throw new Error((data && data.error) || 'Google login verification failed on server');
        }
        if (window.google && window.google.accounts && window.google.accounts.id) {
          try { window.google.accounts.id.cancel(); } catch (e) {}
        }
        updateAuthUI();
      } catch (err) {
        const errEl = document.getElementById('authFormError');
        if (errEl) { errEl.textContent = err.message; errEl.style.display = 'block'; }
      }
    }

    function applySyncedUserData(user) {
      if (!user) return;
      if (Array.isArray(user.watchlist) && user.watchlist.length > 0 && typeof app !== 'undefined') {
        app.watchlist = user.watchlist;
        if (typeof renderWatchlist === 'function') renderWatchlist();
      }
      if (Array.isArray(user.journal) && user.journal.length > 0 && typeof tradeJournalData !== 'undefined') {
        tradeJournalData = user.journal;
        if (typeof saveJournal === 'function') saveJournal();
      }
      if (user.drawingsBySymbol && typeof user.drawingsBySymbol === 'object' && typeof app !== 'undefined') {
        app.drawingsBySymbol = { ...(app.drawingsBySymbol || {}), ...user.drawingsBySymbol };
        try { localStorage.setItem(DRAWINGS_STORAGE_KEY, JSON.stringify(app.drawingsBySymbol)); } catch (e) {}
        if (Array.isArray(app.charts)) {
          app.charts.forEach(c => { if (c && c.symbol && typeof loadDrawingsForChart === 'function') { loadDrawingsForChart(c); c.render(); } });
        }
      }
      if (Array.isArray(user.chartTemplates) && user.chartTemplates.length > 0 && typeof mergeSavedTemplates === 'function') {
        mergeSavedTemplates(user.chartTemplates);
      }
    }

    function triggerGoogleOAuthPopup() {
      const errEl = document.getElementById('authFormError');
      if (errEl) errEl.style.display = 'none';
      if (window.google && window.google.accounts && window.google.accounts.oauth2) {
        try {
          const tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: CP_GOOGLE_CLIENT_ID,
            scope: 'openid email profile',
            callback: async (tokenResp) => {
              if (!tokenResp || !tokenResp.access_token) {
                if (errEl) { errEl.textContent = 'Google sign-in popup was cancelled or blocked.'; errEl.style.display = 'block'; }
                return;
              }
              try {
                const res = await fetch('/api/auth/google-token', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ access_token: tokenResp.access_token })
                });
                const data = await res.json();
                if (!data.ok) throw new Error(data.error || 'Google verification failed');
                persistAuthState(data.token, data.user);
                if (window.google && window.google.accounts && window.google.accounts.id) {
                  try { window.google.accounts.id.cancel(); } catch (e) {}
                }
                applySyncedUserData(data.user);
                updateAuthUI();
              } catch (err) {
                if (errEl) { errEl.textContent = err.message; errEl.style.display = 'block'; }
              }
            }
          });
          tokenClient.requestAccessToken({ prompt: 'select_account' });
          return;
        } catch (e) {}
      }
      if (errEl) {
        errEl.textContent = 'Google OAuth popup requires ' + window.location.origin + ' in Google Cloud Console Authorized Origins.';
        errEl.style.display = 'block';
      }
    }

    function ensureGoogleFallbackVisibility() {
      const wrap = document.getElementById('googleSignInBtnWrap');
      const customBtn = document.getElementById('btnCustomGooglePopup');
      if (!wrap || !customBtn) return;
      const ifr = wrap.querySelector('iframe');
      const rect = ifr ? ifr.getBoundingClientRect() : null;
      if (!ifr || !rect || rect.height < 12 || rect.width < 40) {
        wrap.style.display = 'none';
        customBtn.style.display = 'inline-flex';
      } else {
        wrap.style.display = 'flex';
        customBtn.style.display = 'none';
      }
    }

    function initGoogleSignInButton() {
      const wrap = document.getElementById('googleSignInBtnWrap');
      const customBtn = document.getElementById('btnCustomGooglePopup');
      if (!wrap) return;
      if (window.google && window.google.accounts && window.google.accounts.id) {
        try {
          if (!googleGsiInitialized) {
            window.google.accounts.id.initialize({
              client_id: CP_GOOGLE_CLIENT_ID,
              callback: handleGoogleCredentialResponse
            });
            googleGsiInitialized = true;
          }
          wrap.style.display = 'flex';
          wrap.innerHTML = '';
          window.google.accounts.id.renderButton(wrap, {
            theme: 'filled_black',
            size: 'large',
            shape: 'pill',
            text: 'continue_with',
            width: 260
          });
          try { window.google.accounts.id.prompt(); } catch (e) {}
          setTimeout(ensureGoogleFallbackVisibility, 900);
        } catch (e) {
          if (wrap) wrap.style.display = 'none';
          if (customBtn) customBtn.style.display = 'inline-flex';
          }
      } else {
        if (wrap) wrap.style.display = 'none';
        if (customBtn) customBtn.style.display = 'inline-flex';
        setTimeout(() => {
          if (window.google && window.google.accounts && window.google.accounts.id && !currentAuthUser) {
            initGoogleSignInButton();
          }
        }, 1200);
      }
    }

    async function loadPaymentConfig() {
      try {
        const res = await fetch('/api/payment/config');
        const data = await res.json().catch(() => ({}));
        if (data && data.ok) {
          paymentConfigState.mode = data.mode === 'razorpay' ? 'razorpay' : 'manual_upi';
          if (data.manualUpi) {
            if (data.manualUpi.upiId) paymentConfigState.upiId = data.manualUpi.upiId;
            if (data.manualUpi.payeeName) paymentConfigState.payeeName = data.manualUpi.payeeName;
            if (data.manualUpi.bankLabel) paymentConfigState.bankLabel = data.manualUpi.bankLabel;
            if (data.manualUpi.qrUrl) paymentConfigState.qrUrl = data.manualUpi.qrUrl;
          }
          updateAuthUI();
        }
      } catch {}
    }

    async function openAuthModal() {
      const modal = document.getElementById('authAccountModal');
      if (!modal) return;
      loadPaymentConfig();
      updateAuthUI();
      modal.classList.add('open');
      if (!currentAuthUser) {
        initGoogleSignInButton();
      } else if (currentAuthToken) {
        try {
          const res = await fetch('/api/auth/session?token=' + encodeURIComponent(currentAuthToken));
          const data = await res.json().catch(() => ({}));
          if (data && data.ok && data.user) {
            persistAuthState(currentAuthToken, data.user);
            updateAuthUI();
          } else if (res.status === 401) {
            currentAuthToken = '';
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem('cp_pro_paid_v1');
            if (currentAuthUser) {
              currentAuthUser.plan = 'free';
              localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentAuthUser));
            }
            updateAuthUI();
          }
        } catch {}
      }
    }

    const customGoogleBtn = document.getElementById('btnCustomGooglePopup');
    if (customGoogleBtn) {
      customGoogleBtn.addEventListener('click', triggerGoogleOAuthPopup);
    }

    const authModal = document.getElementById('authAccountModal');
    const btnOpenAuth = document.getElementById('btnOpenAuthModal');
    const btnCloseAuth = document.getElementById('btnCloseAuthModal');
    if (btnOpenAuth) btnOpenAuth.addEventListener('click', openAuthModal);
    if (btnCloseAuth && authModal) btnCloseAuth.addEventListener('click', () => authModal.classList.remove('open'));
    if (authModal) authModal.addEventListener('click', (e) => { if (e.target === authModal) authModal.classList.remove('open'); });

    const btnSignOut = document.getElementById('btnAuthSignOut');
    if (btnSignOut) {
      btnSignOut.addEventListener('click', () => {
        const tokToRevoke = currentAuthToken;
        if (tokToRevoke) {
          fetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: tokToRevoke })
          }).catch(() => {});
        }
        currentAuthToken = '';
        currentAuthUser = null;
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        try { localStorage.removeItem('cp_pro_paid_v1'); } catch {}
        if (window.google && window.google.accounts && window.google.accounts.id) {
          try { window.google.accounts.id.disableAutoSelect(); } catch (e) {}
        }
        updateAuthUI();
        initGoogleSignInButton();
      });
    }

    async function setPlanTier(plan) {
      if (plan !== 'free') return;
      if (!currentAuthToken) {
        const errEl = document.getElementById('authFormError');
        if (errEl) { errEl.textContent = 'Please sign in with Google first to change plan.'; errEl.style.display = 'block'; }
        return;
      }
      try {
        const res = await fetch('/api/auth/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: currentAuthToken, plan: 'free' })
        });
        const data = await res.json();
        if (data.ok && data.user) {
          persistAuthState(currentAuthToken, data.user);
          updateAuthUI();
        }
      } catch (e) {}
    }

    async function startRazorpayProCheckout() {
      const btn = document.getElementById('btnActivateProPlan');
      const statusEl = document.getElementById('razorpayStatusMsg');
      const setStatus = (txt, color = '#94a3b8') => {
        if (statusEl) { statusEl.textContent = txt; statusEl.style.color = color; }
      };

      if (!currentAuthUser || !currentAuthUser.email || !currentAuthToken) {
        setStatus('Please sign in with Google first to upgrade your account.', '#fbbf24');
        initGoogleSignInButton();
        return;
      }

      const selEl = document.getElementById('proBillingSelect');
      const amountPaise = selEl?.value === '199900' ? 199900 : 49900;
      const labelAmt = amountPaise === 199900 ? '₹1,999' : '₹499';

      if (typeof window.Razorpay !== 'function') {
        setStatus('Razorpay Checkout SDK is still loading or blocked. Please refresh and try again.', '#f87171');
        return;
      }

      if (btn) { btn.disabled = true; btn.textContent = 'Creating Order...'; }
      setStatus('Initializing secure Razorpay order...', '#38bdf8');

      try {
        // STEP 1: Backend - Create Order
        const orderRes = await fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Auth-Token': currentAuthToken },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            token: currentAuthToken,
            receipt: 'cp_pro_' + Date.now()
          })
        });
        const orderData = await orderRes.json().catch(() => ({}));
        if (!orderRes.ok || !orderData.order_id || !orderData.key_id) {
          throw new Error(orderData.error || ('Order creation failed (' + orderRes.status + ')'));
        }

        // STEP 2: Frontend - Open Razorpay Standard Checkout Modal
        const rzpOptions = {
          key: orderData.key_id,
          amount: orderData.amount,
          currency: orderData.currency || 'INR',
          name: 'ChartPhisher Pro',
          description: amountPaise === 199900 ? 'ChartPhisher Pro Annual Subscription' : 'ChartPhisher Pro Monthly Subscription',
          order_id: orderData.order_id,
          prefill: {
            name: (currentAuthUser && currentAuthUser.name) || 'Trader',
            email: (currentAuthUser && currentAuthUser.email) || ''
          },
          theme: { color: '#2962ff' },
          handler: async function (response) {
            setStatus('Verifying payment signature...', '#38bdf8');
            try {
              // STEP 3: Backend - Verify Payment Signature
              const verifyRes = await fetch('/api/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Auth-Token': currentAuthToken || '' },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  token: currentAuthToken || '',
                  email: (currentAuthUser && currentAuthUser.email) || '',
                  name: (currentAuthUser && currentAuthUser.name) || ''
                })
              });
              const verifyData = await verifyRes.json().catch(() => ({}));
              if (!verifyRes.ok || !verifyData.verified) {
                throw new Error(verifyData.error || 'Payment signature verification failed');
              }

              if (verifyData.user) {
                persistAuthState(currentAuthToken, verifyData.user);
              } else if (currentAuthUser) {
                currentAuthUser.plan = 'pro';
                persistAuthState(currentAuthToken, currentAuthUser);
              }
              updateAuthUI();
              setStatus(`✓ Payment verified! Pro unlocked (ID: ${verifyData.payment_id})`, '#10b981');
            } catch (verErr) {
              setStatus('Verification failed: ' + verErr.message, '#f87171');
            } finally {
              if (btn) btn.disabled = false;
              updateAuthUI();
            }
          },
          modal: {
            ondismiss: function () {
              setStatus('Payment cancelled by user.', '#fbbf24');
              if (btn) { btn.disabled = false; btn.textContent = `Pay ${labelAmt} & Unlock Pro`; }
            }
          }
        };

        const rzp = new window.Razorpay(rzpOptions);
        rzp.on('payment.failed', function (failResp) {
          const reason = (failResp && failResp.error && (failResp.error.description || failResp.error.reason)) || 'Payment failed';
          setStatus('Payment Failed: ' + reason, '#f87171');
          if (btn) { btn.disabled = false; btn.textContent = `Pay ${labelAmt} & Unlock Pro`; }
        });
        rzp.open();
      } catch (err) {
        setStatus('Checkout error: ' + err.message, '#f87171');
        if (btn) { btn.disabled = false; btn.textContent = `Pay ${labelAmt} & Unlock Pro`; }
      }
    }

    document.getElementById('proBillingSelect')?.addEventListener('change', () => updateAuthUI());
    document.getElementById('btnActivateProPlan')?.addEventListener('click', () => {
      if (paymentConfigState.mode === 'manual_upi') {
        manualUpiForceVisible = true;
        syncManualUpiBoxUI();
        const box = document.getElementById('manualUpiPayBox');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      startRazorpayProCheckout();
    });
    document.getElementById('btnCopyManualUpiId')?.addEventListener('click', () => {
      const upiId = paymentConfigState.upiId || '7764862715@ibl';
      navigator.clipboard?.writeText(upiId).then(() => {
        const btn = document.getElementById('btnCopyManualUpiId');
        if (btn) {
          const prev = btn.textContent;
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = prev; }, 1500);
        }
      }).catch(() => {});
    });
    loadPaymentConfig();
    document.getElementById('btnActivateFreePlan')?.addEventListener('click', () => {
      try { localStorage.removeItem('cp_pro_paid_v1'); } catch {}
      if (currentAuthUser) {
        currentAuthUser.plan = 'free';
        try { localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentAuthUser)); } catch {}
      }
      const statusEl = document.getElementById('razorpayStatusMsg');
      if (statusEl) statusEl.textContent = '';
      setPlanTier('free');
      updateAuthUI();
    });

    // Pure native Google One Tap prompt on boot ONLY if user is NOT signed in on an HTTPS origin
    function triggerGoogleOneTapOnBoot(attempt = 0) {
      if (currentAuthUser || localStorage.getItem(AUTH_USER_KEY)) return;
      if (window.location.protocol !== 'https:') return;
      if (window.google && window.google.accounts && window.google.accounts.id) {
        try {
          if (!googleGsiInitialized) {
            window.google.accounts.id.initialize({
              client_id: CP_GOOGLE_CLIENT_ID,
              callback: handleGoogleCredentialResponse,
              auto_select: false,
              use_fedcm_for_prompt: false,
              cancel_on_tap_outside: false
            });
            googleGsiInitialized = true;
          }
          window.google.accounts.id.prompt(() => {});
        } catch (e) {}
      } else if (attempt < 8) {
        setTimeout(() => triggerGoogleOneTapOnBoot(attempt + 1), 650);
      }
    }

    // Restore session on boot & trigger native Google One Tap popup ONLY when signed out
    (async function restoreAuthSession() {
      updateAuthUI();
      if (currentAuthToken) {
        try {
          const res = await fetch('/api/auth/session?token=' + encodeURIComponent(currentAuthToken));
          const data = await res.json().catch(() => ({}));
          if (data && data.ok && data.user) {
            persistAuthState(currentAuthToken, data.user);
            applySyncedUserData(data.user);
          } else if (res.status === 401) {
            currentAuthToken = '';
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem('cp_pro_paid_v1');
            if (currentAuthUser) {
              currentAuthUser.plan = 'free';
              try { localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentAuthUser)); } catch {}
            }
          }
        } catch (e) {}
      } else if (currentAuthUser && currentAuthUser.plan === 'pro') {
        currentAuthUser.plan = 'free';
        try {
          localStorage.removeItem('cp_pro_paid_v1');
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentAuthUser));
        } catch {}
      }
      updateAuthUI();
      if (!currentAuthUser) {
        setTimeout(() => {
          if (!currentAuthUser && !localStorage.getItem(AUTH_USER_KEY)) {
            triggerGoogleOneTapOnBoot(0);
          }
        }, 1100);
      }
    })();

