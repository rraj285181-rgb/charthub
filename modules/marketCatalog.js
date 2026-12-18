    // Binance Crypto List (Core Top Coins + ~500+ USDT Spot Pairs Loaded Dynamically)
    const BINANCE_CRYPTO_LIST = [
      { symbol: 'BTCUSDT', name: 'Bitcoin', icon: '₿', color: '#f7931a', category: 'Major' },
      { symbol: 'ETHUSDT', name: 'Ethereum', icon: 'Ξ', color: '#627eea', category: 'Major' },
      { symbol: 'SOLUSDT', name: 'Solana', icon: '◎', color: '#14f195', category: 'Layer 1' },
      { symbol: 'BNBUSDT', name: 'BNB', icon: 'B', color: '#f3ba2f', category: 'Major' },
      { symbol: 'XRPUSDT', name: 'XRP', icon: '✕', color: '#23292f', category: 'Major' },
      { symbol: 'DOGEUSDT', name: 'Dogecoin', icon: 'Ð', color: '#c2a633', category: 'Meme' },
      { symbol: 'ADAUSDT', name: 'Cardano', icon: '₳', color: '#0033ad', category: 'Layer 1' },
      { symbol: 'AVAXUSDT', name: 'Avalanche', icon: '▲', color: '#e84142', category: 'Layer 1' },
      { symbol: 'LINKUSDT', name: 'Chainlink', icon: '⬡', color: '#375bd2', category: 'DeFi' },
      { symbol: 'SUIUSDT', name: 'Sui', icon: '💧', color: '#2a82e4', category: 'Layer 1' },
      { symbol: 'PEPEUSDT', name: 'Pepe', icon: '🐸', color: '#4caf50', category: 'Meme' },
      { symbol: 'SHIBUSDT', name: 'Shiba Inu', icon: '🐕', color: '#f05a28', category: 'Meme' },
      { symbol: 'NEARUSDT', name: 'NEAR Protocol', icon: 'N', color: '#555555', category: 'Layer 1' },
      { symbol: 'MATICUSDT', name: 'Polygon', icon: '⬡', color: '#8247e5', category: 'Layer 2' },
      { symbol: 'DOTUSDT', name: 'Polkadot', icon: '●', color: '#e6007a', category: 'Layer 1' },
      { symbol: 'LTCUSDT', name: 'Litecoin', icon: 'Ł', color: '#345d9d', category: 'Major' },
      { symbol: 'TRXUSDT', name: 'TRON', icon: 'T', color: '#eb0029', category: 'Layer 1' },
      { symbol: 'BCHUSDT', name: 'Bitcoin Cash', icon: '₿', color: '#8dc351', category: 'Major' },
      { symbol: 'UNIUSDT', name: 'Uniswap', icon: '🦄', color: '#ff007a', category: 'DeFi' },
      { symbol: 'APTUSDT', name: 'Aptos', icon: 'A', color: '#222222', category: 'Layer 1' },
      { symbol: 'ARBUSDT', name: 'Arbitrum', icon: 'ARB', color: '#28a0f0', category: 'Layer 2' },
      { symbol: 'OPUSDT', name: 'Optimism', icon: 'OP', color: '#ff0420', category: 'Layer 2' },
      { symbol: 'INJUSDT', name: 'Injective', icon: 'INJ', color: '#00a3ff', category: 'Layer 1' },
      { symbol: 'TONUSDT', name: 'Toncoin', icon: 'TON', color: '#0098ea', category: 'Layer 1' },
      { symbol: 'AAVEUSDT', name: 'Aave', icon: 'AAVE', color: '#b6509e', category: 'DeFi' },
      { symbol: 'WIFUSDT', name: 'Dogwifhat', icon: '🐕', color: '#ea580c', category: 'Meme' },
      { symbol: 'BONKUSDT', name: 'Bonk', icon: '🐶', color: '#f59e0b', category: 'Meme' },
      { symbol: 'FLOKIUSDT', name: 'Floki', icon: '⚔️', color: '#d97706', category: 'Meme' },
      { symbol: 'MKRUSDT', name: 'Maker', icon: 'M', color: '#1aab9b', category: 'DeFi' },
      { symbol: 'LDOUSDT', name: 'Lido DAO', icon: '💧', color: '#00a3ff', category: 'DeFi' },
      { symbol: 'PENDLEUSDT', name: 'Pendle', icon: 'P', color: '#2563eb', category: 'DeFi' },
      { symbol: 'CRVUSDT', name: 'Curve DAO', icon: 'C', color: '#dc2626', category: 'DeFi' },
      { symbol: 'RENDERUSDT', name: 'Render', icon: 'R', color: '#e11d48', category: 'AI & Layer 2' },
      { symbol: 'FETUSDT', name: 'Artificial Superintelligence', icon: 'AI', color: '#4f46e5', category: 'AI & Layer 2' },
      { symbol: 'TIAUSDT', name: 'Celestia', icon: 'T', color: '#7c3aed', category: 'Layer 1' },
      { symbol: 'KASUSDT', name: 'Kaspa', icon: 'K', color: '#70c7ba', category: 'Layer 1' },
      { symbol: 'ICPUSDT', name: 'Internet Computer', icon: '∞', color: '#29abe2', category: 'Layer 1' },
      { symbol: 'STXUSDT', name: 'Stacks', icon: 'STX', color: '#fc6432', category: 'Layer 2' },
      { symbol: 'SEIUSDT', name: 'Sei', icon: 'SEI', color: '#9b1c1c', category: 'Layer 1' },
      { symbol: 'TAOUSDT', name: 'Bittensor', icon: 'τ', color: '#2b2b2b', category: 'AI & Layer 2' },
      { symbol: 'JUPUSDT', name: 'Jupiter', icon: 'JUP', color: '#10b981', category: 'DeFi' },
      { symbol: 'RUNEUSDT', name: 'THORChain', icon: 'ᚱ', color: '#33ff99', category: 'DeFi' },
      { symbol: 'ETHBTC', display: 'ETH/BTC', name: 'Ethereum / Bitcoin', icon: 'Ξ₿', color: '#627eea', category: 'Crypto Cross' },
      { symbol: 'SOLBTC', display: 'SOL/BTC', name: 'Solana / Bitcoin', icon: '◎₿', color: '#14f195', category: 'Crypto Cross' },
      { symbol: 'BNBBTC', display: 'BNB/BTC', name: 'BNB / Bitcoin', icon: 'B₿', color: '#f3ba2f', category: 'Crypto Cross' },
      { symbol: 'XRPBTC', display: 'XRP/BTC', name: 'XRP / Bitcoin', icon: '✕₿', color: '#23292f', category: 'Crypto Cross' },
      { symbol: 'DOGEBTC', display: 'DOGE/BTC', name: 'Dogecoin / Bitcoin', icon: 'Ð₿', color: '#c2a633', category: 'Crypto Cross' },
      { symbol: 'LTCBTC', display: 'LTC/BTC', name: 'Litecoin / Bitcoin', icon: 'Ł₿', color: '#345d9d', category: 'Crypto Cross' },
      { symbol: 'SOLETH', display: 'SOL/ETH', name: 'Solana / Ethereum', icon: '◎Ξ', color: '#14f195', category: 'Crypto Cross' },
      { symbol: 'ADAETH', display: 'ADA/ETH', name: 'Cardano / Ethereum', icon: '₳Ξ', color: '#0033ad', category: 'Crypto Cross' },
      { symbol: 'LINKBTC', display: 'LINK/BTC', name: 'Chainlink / Bitcoin', icon: '⬡₿', color: '#375bd2', category: 'Crypto Cross' },
      { symbol: 'BTCEUR', display: 'BTC/EUR', name: 'Bitcoin / Euro', icon: '₿€', color: '#f7931a', category: 'Crypto Fiat' },
      { symbol: 'BTCGBP', display: 'BTC/GBP', name: 'Bitcoin / British Pound', icon: '₿£', color: '#f7931a', category: 'Crypto Fiat' },
      { symbol: 'ETHEUR', display: 'ETH/EUR', name: 'Ethereum / Euro', icon: 'Ξ€', color: '#627eea', category: 'Crypto Fiat' },
      { symbol: 'ETHGBP', display: 'ETH/GBP', name: 'Ethereum / British Pound', icon: 'Ξ£', color: '#627eea', category: 'Crypto Fiat' },
      { symbol: 'BTCFDUSD', display: 'BTC/FDUSD', name: 'Bitcoin / First Digital USD', icon: '₿$', color: '#f7931a', category: 'Stablecoin' },
      { symbol: 'ETHFDUSD', display: 'ETH/FDUSD', name: 'Ethereum / First Digital USD', icon: 'Ξ$', color: '#627eea', category: 'Stablecoin' },
      { symbol: 'USDCUSDT', display: 'USDC/USDT', name: 'USD Coin / Tether', icon: '$$', color: '#2775ca', category: 'Stablecoin' },
      { symbol: 'EURUSDT', display: 'EUR/USDT', name: 'Euro / Tether', icon: '€$', color: '#0052b4', category: 'Crypto Fiat' }
    ];

    // Major, Cross, INR & EM Forex Pairs (Pure Currency Pairs; legacy Commodity fallback stays filtered out in Forex views)
    const FOREX_LIST = [
      { symbol: 'EURUSD=X', display: 'EUR/USD', name: 'Euro / US Dollar', icon: '€', color: '#0052b4', category: 'Major' },
      { symbol: 'GBPUSD=X', display: 'GBP/USD', name: 'British Pound / US Dollar', icon: '£', color: '#c8102e', category: 'Major' },
      { symbol: 'USDJPY=X', display: 'USD/JPY', name: 'US Dollar / Japanese Yen', icon: '¥', color: '#bc002d', category: 'Major' },
      { symbol: 'USDINR=X', display: 'USD/INR', name: 'US Dollar / Indian Rupee', icon: '₹', color: '#0284c7', category: 'INR Cross' },
      { symbol: 'AUDUSD=X', display: 'AUD/USD', name: 'Australian Dollar / US Dollar', icon: 'A$', color: '#00843d', category: 'Major' },
      { symbol: 'USDCAD=X', display: 'USD/CAD', name: 'US Dollar / Canadian Dollar', icon: 'C$', color: '#d90429', category: 'Major' },
      { symbol: 'USDCHF=X', display: 'USD/CHF', name: 'US Dollar / Swiss Franc', icon: '₣', color: '#d52b1e', category: 'Major' },
      { symbol: 'NZDUSD=X', display: 'NZD/USD', name: 'New Zealand Dollar / US Dollar', icon: 'NZ$', color: '#00247d', category: 'Major' },
      { symbol: 'EURGBP=X', display: 'EUR/GBP', name: 'Euro / British Pound', icon: '€', color: '#0052b4', category: 'Minor Cross' },
      { symbol: 'EURJPY=X', display: 'EUR/JPY', name: 'Euro / Japanese Yen', icon: '€', color: '#0052b4', category: 'Minor Cross' },
      { symbol: 'GBPJPY=X', display: 'GBP/JPY', name: 'British Pound / Japanese Yen', icon: '£', color: '#c8102e', category: 'Minor Cross' },
      { symbol: 'EURAUD=X', display: 'EUR/AUD', name: 'Euro / Australian Dollar', icon: 'EA', color: '#0284c7', category: 'Minor Cross' },
      { symbol: 'EURCAD=X', display: 'EUR/CAD', name: 'Euro / Canadian Dollar', icon: 'EC', color: '#1d4ed8', category: 'Minor Cross' },
      { symbol: 'EURCHF=X', display: 'EUR/CHF', name: 'Euro / Swiss Franc', icon: 'EF', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'EURNZD=X', display: 'EUR/NZD', name: 'Euro / New Zealand Dollar', icon: 'EN', color: '#0f766e', category: 'Minor Cross' },
      { symbol: 'GBPAUD=X', display: 'GBP/AUD', name: 'British Pound / Australian Dollar', icon: 'GA', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'GBPCAD=X', display: 'GBP/CAD', name: 'British Pound / Canadian Dollar', icon: 'GC', color: '#991b1b', category: 'Minor Cross' },
      { symbol: 'GBPCHF=X', display: 'GBP/CHF', name: 'British Pound / Swiss Franc', icon: 'GF', color: '#b91c1c', category: 'Minor Cross' },
      { symbol: 'GBPNZD=X', display: 'GBP/NZD', name: 'British Pound / New Zealand Dollar', icon: 'GN', color: '#9f1239', category: 'Minor Cross' },
      { symbol: 'AUDJPY=X', display: 'AUD/JPY', name: 'Australian Dollar / Japanese Yen', icon: 'AJ', color: '#15803d', category: 'Minor Cross' },
      { symbol: 'AUDCAD=X', display: 'AUD/CAD', name: 'Australian Dollar / Canadian Dollar', icon: 'AC', color: '#166534', category: 'Minor Cross' },
      { symbol: 'AUDCHF=X', display: 'AUD/CHF', name: 'Australian Dollar / Swiss Franc', icon: 'AF', color: '#047857', category: 'Minor Cross' },
      { symbol: 'AUDNZD=X', display: 'AUD/NZD', name: 'Australian Dollar / New Zealand Dollar', icon: 'AN', color: '#065f46', category: 'Minor Cross' },
      { symbol: 'CADJPY=X', display: 'CAD/JPY', name: 'Canadian Dollar / Japanese Yen', icon: 'CJ', color: '#dc2626', category: 'Minor Cross' },
      { symbol: 'CHFJPY=X', display: 'CHF/JPY', name: 'Swiss Franc / Japanese Yen', icon: 'FJ', color: '#e11d48', category: 'Minor Cross' },
      { symbol: 'NZDJPY=X', display: 'NZD/JPY', name: 'New Zealand Dollar / Japanese Yen', icon: 'NJ', color: '#1e40af', category: 'Minor Cross' },
      { symbol: 'NZDCAD=X', display: 'NZD/CAD', name: 'New Zealand Dollar / Canadian Dollar', icon: 'NC', color: '#1d4ed8', category: 'Minor Cross' },
      { symbol: 'EURINR=X', display: 'EUR/INR', name: 'Euro / Indian Rupee', icon: '€₹', color: '#0ea5e9', category: 'INR Cross' },
      { symbol: 'GBPINR=X', display: 'GBP/INR', name: 'British Pound / Indian Rupee', icon: '£₹', color: '#db2777', category: 'INR Cross' },
      { symbol: 'JPYINR=X', display: 'JPY/INR', name: 'Japanese Yen / Indian Rupee', icon: '¥₹', color: '#f97316', category: 'INR Cross' },
      { symbol: 'AEDINR=X', display: 'AED/INR', name: 'UAE Dirham / Indian Rupee', icon: 'AE', color: '#089981', category: 'INR Cross' },
      { symbol: 'USDSGD=X', display: 'USD/SGD', name: 'US Dollar / Singapore Dollar', icon: 'S$', color: '#4f46e5', category: 'Exotics' },
      { symbol: 'USDHKD=X', display: 'USD/HKD', name: 'US Dollar / Hong Kong Dollar', icon: 'HK', color: '#6d28d9', category: 'Exotics' },
      { symbol: 'USDCNH=X', display: 'USD/CNH', name: 'US Dollar / Offshore Yuan', icon: '¥', color: '#b91c1c', category: 'Exotics' },
      { symbol: 'USDMXN=X', display: 'USD/MXN', name: 'US Dollar / Mexican Peso', icon: 'MX', color: '#16a34a', category: 'Exotics' },
      { symbol: 'USDZAR=X', display: 'USD/ZAR', name: 'US Dollar / South African Rand', icon: 'ZA', color: '#ca8a04', category: 'Exotics' },
      { symbol: 'USDTRY=X', display: 'USD/TRY', name: 'US Dollar / Turkish Lira', icon: '₺', color: '#dc2626', category: 'Exotics' },
      { symbol: 'USDKRW=X', display: 'USD/KRW', name: 'US Dollar / South Korean Won', icon: '₩', color: '#2563eb', category: 'Exotics' },
      { symbol: 'USDBRL=X', display: 'USD/BRL', name: 'US Dollar / Brazilian Real', icon: 'R$', color: '#15803d', category: 'Exotics' },
      { symbol: 'XAUUSD', display: 'XAU/USD', name: 'Gold Spot / US Dollar', icon: 'Au', color: '#eab308', category: 'Commodity' },
      { symbol: 'XAGUSD', display: 'XAG/USD', name: 'Silver Spot / US Dollar', icon: 'Ag', color: '#94a3b8', category: 'Commodity' },
      { symbol: 'CL=F', display: 'USOIL', name: 'Light Crude Oil Futures', icon: 'CL', color: '#1e293b', category: 'Commodity' },
      { symbol: 'NG=F', display: 'NATGAS', name: 'Natural Gas Futures', icon: 'NG', color: '#0284c7', category: 'Commodity' },
      { symbol: 'HG=F', display: 'COPPER', name: 'Copper Futures', icon: 'Cu', color: '#b45309', category: 'Commodity' },
      { symbol: 'EURTRY=X', display: 'EUR/TRY', name: 'Euro / Turkish Lira', icon: 'E₺', color: '#dc2626', category: 'Exotics' },
      { symbol: 'EURZAR=X', display: 'EUR/ZAR', name: 'Euro / South African Rand', icon: 'EZ', color: '#ca8a04', category: 'Exotics' },
      { symbol: 'EURPLN=X', display: 'EUR/PLN', name: 'Euro / Polish Zloty', icon: 'EP', color: '#be123c', category: 'Exotics' },
      { symbol: 'USDTHB=X', display: 'USD/THB', name: 'US Dollar / Thai Baht', icon: '฿', color: '#15803d', category: 'Exotics' },
      { symbol: 'USDIDR=X', display: 'USD/IDR', name: 'US Dollar / Indonesian Rupiah', icon: 'Rp', color: '#b91c1c', category: 'Exotics' },
      { symbol: 'USDMYR=X', display: 'USD/MYR', name: 'US Dollar / Malaysian Ringgit', icon: 'RM', color: '#d97706', category: 'Exotics' },
      { symbol: 'USDPHP=X', display: 'USD/PHP', name: 'US Dollar / Philippine Peso', icon: '₱', color: '#0284c7', category: 'Exotics' },
      { symbol: 'USDSEK=X', display: 'USD/SEK', name: 'US Dollar / Swedish Krona', icon: 'SK', color: '#0369a1', category: 'Exotics' },
      { symbol: 'USDNOK=X', display: 'USD/NOK', name: 'US Dollar / Norwegian Krone', icon: 'NK', color: '#2563eb', category: 'Exotics' },
      { symbol: 'USDDKK=X', display: 'USD/DKK', name: 'US Dollar / Danish Krone', icon: 'DK', color: '#dc2626', category: 'Exotics' },
      { symbol: 'USDPLN=X', display: 'USD/PLN', name: 'US Dollar / Polish Zloty', icon: 'zł', color: '#be123c', category: 'Exotics' },
      { symbol: 'USDCZK=X', display: 'USD/CZK', name: 'US Dollar / Czech Koruna', icon: 'Kč', color: '#089981', category: 'Exotics' },
      { symbol: 'USDHUF=X', display: 'USD/HUF', name: 'US Dollar / Hungarian Forint', icon: 'Ft', color: '#16a34a', category: 'Exotics' },
      { symbol: 'USDILS=X', display: 'USD/ILS', name: 'US Dollar / Israeli Shekel', icon: '₪', color: '#0284c7', category: 'Exotics' },
      { symbol: 'SARINR=X', display: 'SAR/INR', name: 'Saudi Riyal / Indian Rupee', icon: 'SR', color: '#15803d', category: 'INR Cross' },
      { symbol: 'SGDINR=X', display: 'SGD/INR', name: 'Singapore Dollar / Indian Rupee', icon: 'S₹', color: '#4f46e5', category: 'INR Cross' },
      { symbol: 'CADINR=X', display: 'CAD/INR', name: 'Canadian Dollar / Indian Rupee', icon: 'C₹', color: '#d90429', category: 'INR Cross' },
      { symbol: 'AUDINR=X', display: 'AUD/INR', name: 'Australian Dollar / Indian Rupee', icon: 'A₹', color: '#00843d', category: 'INR Cross' },
      { symbol: 'USDAED=X', display: 'USD/AED', name: 'US Dollar / UAE Dirham', icon: 'AED', color: '#089981', category: 'Exotics' },
      { symbol: 'USDSAR=X', display: 'USD/SAR', name: 'US Dollar / Saudi Riyal', icon: 'SAR', color: '#15803d', category: 'Exotics' },
      { symbol: 'USDQAR=X', display: 'USD/QAR', name: 'US Dollar / Qatari Riyal', icon: 'QAR', color: '#831843', category: 'Exotics' },
      { symbol: 'USDKWD=X', display: 'USD/KWD', name: 'US Dollar / Kuwaiti Dinar', icon: 'KWD', color: '#0284c7', category: 'Exotics' },
      { symbol: 'USDBHD=X', display: 'USD/BHD', name: 'US Dollar / Bahraini Dinar', icon: 'BHD', color: '#dc2626', category: 'Exotics' },
      { symbol: 'USDOMR=X', display: 'USD/OMR', name: 'US Dollar / Omani Rial', icon: 'OMR', color: '#ca8a04', category: 'Exotics' },
      { symbol: 'USDCLP=X', display: 'USD/CLP', name: 'US Dollar / Chilean Peso', icon: 'CLP', color: '#dc2626', category: 'Exotics' },
      { symbol: 'USDCOP=X', display: 'USD/COP', name: 'US Dollar / Colombian Peso', icon: 'COP', color: '#ea580c', category: 'Exotics' },
      { symbol: 'USDPEN=X', display: 'USD/PEN', name: 'US Dollar / Peruvian Sol', icon: 'PEN', color: '#b91c1c', category: 'Exotics' },
      { symbol: 'USDARS=X', display: 'USD/ARS', name: 'US Dollar / Argentine Peso', icon: 'ARS', color: '#0284c7', category: 'Exotics' },
      { symbol: 'USDVND=X', display: 'USD/VND', name: 'US Dollar / Vietnamese Dong', icon: '₫', color: '#dc2626', category: 'Exotics' },
      { symbol: 'USDTWD=X', display: 'USD/TWD', name: 'US Dollar / Taiwan Dollar', icon: 'NT$', color: '#2563eb', category: 'Exotics' },
      { symbol: 'SGDJPY=X', display: 'SGD/JPY', name: 'Singapore Dollar / Japanese Yen', icon: 'SJ', color: '#4f46e5', category: 'Minor Cross' },
      { symbol: 'HKDJPY=X', display: 'HKD/JPY', name: 'Hong Kong Dollar / Japanese Yen', icon: 'HJ', color: '#6d28d9', category: 'Minor Cross' },
      { symbol: 'AUDSGD=X', display: 'AUD/SGD', name: 'Australian Dollar / Singapore Dollar', icon: 'AS', color: '#00843d', category: 'Minor Cross' },
      { symbol: 'EURCZK=X', display: 'EUR/CZK', name: 'Euro / Czech Koruna', icon: 'EKč', color: '#089981', category: 'Exotics' },
      { symbol: 'EURHUF=X', display: 'EUR/HUF', name: 'Euro / Hungarian Forint', icon: 'EFt', color: '#16a34a', category: 'Exotics' },
      { symbol: 'EURNOK=X', display: 'EUR/NOK', name: 'Euro / Norwegian Krone', icon: 'ENK', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'EURSEK=X', display: 'EUR/SEK', name: 'Euro / Swedish Krona', icon: 'ESK', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'EURDKK=X', display: 'EUR/DKK', name: 'Euro / Danish Krone', icon: 'EDK', color: '#dc2626', category: 'Minor Cross' },
      { symbol: 'GBPSEK=X', display: 'GBP/SEK', name: 'British Pound / Swedish Krona', icon: 'GSK', color: '#991b1b', category: 'Minor Cross' },
      { symbol: 'GBPNOK=X', display: 'GBP/NOK', name: 'British Pound / Norwegian Krone', icon: 'GNK', color: '#b91c1c', category: 'Minor Cross' },
      { symbol: 'NZDCHF=X', display: 'NZD/CHF', name: 'New Zealand Dollar / Swiss Franc', icon: 'NCF', color: '#0f766e', category: 'Minor Cross' },
      { symbol: 'CADCHF=X', display: 'CAD/CHF', name: 'Canadian Dollar / Swiss Franc', icon: 'CCF', color: '#d90429', category: 'Minor Cross' },
      { symbol: 'CHFHUF=X', display: 'CHF/HUF', name: 'Swiss Franc / Hungarian Forint', icon: 'FHF', color: '#16a34a', category: 'Exotics' },
      { symbol: 'QARINR=X', display: 'QAR/INR', name: 'Qatari Riyal / Indian Rupee', icon: 'Q₹', color: '#831843', category: 'INR Cross' },
      { symbol: 'KWDINR=X', display: 'KWD/INR', name: 'Kuwaiti Dinar / Indian Rupee', icon: 'K₹', color: '#0284c7', category: 'INR Cross' },
      { symbol: 'CNYINR=X', display: 'CNY/INR', name: 'Chinese Yuan / Indian Rupee', icon: '¥₹', color: '#b91c1c', category: 'INR Cross' },
      { symbol: 'MYRINR=X', display: 'MYR/INR', name: 'Malaysian Ringgit / Indian Rupee', icon: 'M₹', color: '#d97706', category: 'INR Cross' },
      { symbol: 'THBINR=X', display: 'THB/INR', name: 'Thai Baht / Indian Rupee', icon: '฿₹', color: '#15803d', category: 'INR Cross' },
      { symbol: 'NZDINR=X', display: 'NZD/INR', name: 'New Zealand Dollar / Indian Rupee', icon: 'N₹', color: '#00247d', category: 'INR Cross' },
      { symbol: 'CHFINR=X', display: 'CHF/INR', name: 'Swiss Franc / Indian Rupee', icon: '₣₹', color: '#d52b1e', category: 'INR Cross' },
      // European Major & Minor Crosses
      { symbol: 'EURSGD=X', display: 'EUR/SGD', name: 'Euro / Singapore Dollar', icon: 'ES$', color: '#0052b4', category: 'Minor Cross' },
      { symbol: 'EURHKD=X', display: 'EUR/HKD', name: 'Euro / Hong Kong Dollar', icon: 'EHK', color: '#0052b4', category: 'Minor Cross' },
      { symbol: 'EURCNH=X', display: 'EUR/CNH', name: 'Euro / Offshore Yuan', icon: 'E¥', color: '#b91c1c', category: 'Minor Cross' },
      { symbol: 'EURMXN=X', display: 'EUR/MXN', name: 'Euro / Mexican Peso', icon: 'EMX', color: '#16a34a', category: 'Minor Cross' },
      { symbol: 'EURBRL=X', display: 'EUR/BRL', name: 'Euro / Brazilian Real', icon: 'ER$', color: '#15803d', category: 'Minor Cross' },
      { symbol: 'EURILS=X', display: 'EUR/ILS', name: 'Euro / Israeli Shekel', icon: 'E₪', color: '#0284c7', category: 'Minor Cross' },
      { symbol: 'EURRON=X', display: 'EUR/RON', name: 'Euro / Romanian Leu', icon: 'ERO', color: '#0052b4', category: 'Exotics' },
      { symbol: 'EURBGN=X', display: 'EUR/BGN', name: 'Euro / Bulgarian Lev', icon: 'EBG', color: '#1d4ed8', category: 'Exotics' },
      { symbol: 'EURRUB=X', display: 'EUR/RUB', name: 'Euro / Russian Ruble', icon: 'E₽', color: '#dc2626', category: 'Exotics' },
      // GBP Crosses
      { symbol: 'GBPDKK=X', display: 'GBP/DKK', name: 'British Pound / Danish Krone', icon: 'GDK', color: '#c8102e', category: 'Minor Cross' },
      { symbol: 'GBPPLN=X', display: 'GBP/PLN', name: 'British Pound / Polish Zloty', icon: 'Gzł', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'GBPCZK=X', display: 'GBP/CZK', name: 'British Pound / Czech Koruna', icon: 'GKč', color: '#089981', category: 'Minor Cross' },
      { symbol: 'GBPHUF=X', display: 'GBP/HUF', name: 'British Pound / Hungarian Forint', icon: 'GFt', color: '#16a34a', category: 'Minor Cross' },
      { symbol: 'GBPSGD=X', display: 'GBP/SGD', name: 'British Pound / Singapore Dollar', icon: 'GS$', color: '#4f46e5', category: 'Minor Cross' },
      { symbol: 'GBPHKD=X', display: 'GBP/HKD', name: 'British Pound / Hong Kong Dollar', icon: 'GHK', color: '#6d28d9', category: 'Minor Cross' },
      { symbol: 'GBPZAR=X', display: 'GBP/ZAR', name: 'British Pound / South African Rand', icon: 'GZA', color: '#ca8a04', category: 'Minor Cross' },
      { symbol: 'GBPMXN=X', display: 'GBP/MXN', name: 'British Pound / Mexican Peso', icon: 'GMX', color: '#16a34a', category: 'Minor Cross' },
      { symbol: 'GBPTRY=X', display: 'GBP/TRY', name: 'British Pound / Turkish Lira', icon: 'G₺', color: '#dc2626', category: 'Minor Cross' },
      // AUD & NZD Crosses
      { symbol: 'AUDHKD=X', display: 'AUD/HKD', name: 'Australian Dollar / Hong Kong Dollar', icon: 'AHK', color: '#00843d', category: 'Minor Cross' },
      { symbol: 'AUDZAR=X', display: 'AUD/ZAR', name: 'Australian Dollar / South African Rand', icon: 'AZA', color: '#ca8a04', category: 'Minor Cross' },
      { symbol: 'AUDSEK=X', display: 'AUD/SEK', name: 'Australian Dollar / Swedish Krona', icon: 'ASK', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'AUDNOK=X', display: 'AUD/NOK', name: 'Australian Dollar / Norwegian Krone', icon: 'ANK', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'AUDPLN=X', display: 'AUD/PLN', name: 'Australian Dollar / Polish Zloty', icon: 'Azł', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'NZDSGD=X', display: 'NZD/SGD', name: 'New Zealand Dollar / Singapore Dollar', icon: 'NS$', color: '#00247d', category: 'Minor Cross' },
      // CAD Crosses
      { symbol: 'CADSGD=X', display: 'CAD/SGD', name: 'Canadian Dollar / Singapore Dollar', icon: 'CS$', color: '#d90429', category: 'Minor Cross' },
      { symbol: 'CADHKD=X', display: 'CAD/HKD', name: 'Canadian Dollar / Hong Kong Dollar', icon: 'CHK', color: '#d90429', category: 'Minor Cross' },
      { symbol: 'CADNOK=X', display: 'CAD/NOK', name: 'Canadian Dollar / Norwegian Krone', icon: 'CNK', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'CADSEK=X', display: 'CAD/SEK', name: 'Canadian Dollar / Swedish Krona', icon: 'CSK', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'CADMXN=X', display: 'CAD/MXN', name: 'Canadian Dollar / Mexican Peso', icon: 'CMX', color: '#16a34a', category: 'Minor Cross' },
      // CHF Crosses
      { symbol: 'CHFPLN=X', display: 'CHF/PLN', name: 'Swiss Franc / Polish Zloty', icon: 'Fzł', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'CHFCZK=X', display: 'CHF/CZK', name: 'Swiss Franc / Czech Koruna', icon: 'FKč', color: '#089981', category: 'Minor Cross' },
      { symbol: 'CHFSEK=X', display: 'CHF/SEK', name: 'Swiss Franc / Swedish Krona', icon: 'FSK', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'CHFNOK=X', display: 'CHF/NOK', name: 'Swiss Franc / Norwegian Krone', icon: 'FNK', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'CHFSGD=X', display: 'CHF/SGD', name: 'Swiss Franc / Singapore Dollar', icon: 'FS$', color: '#4f46e5', category: 'Minor Cross' },
      { symbol: 'CHFZAR=X', display: 'CHF/ZAR', name: 'Swiss Franc / South African Rand', icon: 'FZA', color: '#ca8a04', category: 'Minor Cross' },
      // JPY Crosses
      { symbol: 'CNHJPY=X', display: 'CNH/JPY', name: 'Offshore Yuan / Japanese Yen', icon: '¥J', color: '#b91c1c', category: 'Minor Cross' },
      { symbol: 'ZARJPY=X', display: 'ZAR/JPY', name: 'South African Rand / Japanese Yen', icon: 'ZJ', color: '#ca8a04', category: 'Minor Cross' },
      { symbol: 'MXNJPY=X', display: 'MXN/JPY', name: 'Mexican Peso / Japanese Yen', icon: 'MJ', color: '#16a34a', category: 'Minor Cross' },
      { symbol: 'TRYJPY=X', display: 'TRY/JPY', name: 'Turkish Lira / Japanese Yen', icon: 'TJ', color: '#dc2626', category: 'Minor Cross' },
      { symbol: 'PLNJPY=X', display: 'PLN/JPY', name: 'Polish Zloty / Japanese Yen', icon: 'PJ', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'NOKJPY=X', display: 'NOK/JPY', name: 'Norwegian Krone / Japanese Yen', icon: 'NJ', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'SEKJPY=X', display: 'SEK/JPY', name: 'Swedish Krona / Japanese Yen', icon: 'SJ', color: '#0369a1', category: 'Minor Cross' },
      // Scandinavian & European Inter-currency
      { symbol: 'NOKSEK=X', display: 'NOK/SEK', name: 'Norwegian Krone / Swedish Krona', icon: 'NS', color: '#2563eb', category: 'Minor Cross' },
      { symbol: 'SEKNOK=X', display: 'SEK/NOK', name: 'Swedish Krona / Norwegian Krone', icon: 'SN', color: '#0369a1', category: 'Minor Cross' },
      { symbol: 'DKKNOK=X', display: 'DKK/NOK', name: 'Danish Krone / Norwegian Krone', icon: 'DN', color: '#dc2626', category: 'Minor Cross' },
      { symbol: 'DKKSEK=X', display: 'DKK/SEK', name: 'Danish Krone / Swedish Krona', icon: 'DS', color: '#dc2626', category: 'Minor Cross' },
      { symbol: 'PLNCZK=X', display: 'PLN/CZK', name: 'Polish Zloty / Czech Koruna', icon: 'PzK', color: '#be123c', category: 'Minor Cross' },
      { symbol: 'CZKHUF=X', display: 'CZK/HUF', name: 'Czech Koruna / Hungarian Forint', icon: 'KcF', color: '#089981', category: 'Minor Cross' },
      // Asian Crosses
      { symbol: 'SGDMYR=X', display: 'SGD/MYR', name: 'Singapore Dollar / Malaysian Ringgit', icon: 'SM', color: '#4f46e5', category: 'Minor Cross' },
      { symbol: 'SGDTHB=X', display: 'SGD/THB', name: 'Singapore Dollar / Thai Baht', icon: 'ST', color: '#15803d', category: 'Minor Cross' },
      { symbol: 'SGDIDR=X', display: 'SGD/IDR', name: 'Singapore Dollar / Indonesian Rupiah', icon: 'SI', color: '#b91c1c', category: 'Minor Cross' },
      { symbol: 'SGDPHP=X', display: 'SGD/PHP', name: 'Singapore Dollar / Philippine Peso', icon: 'SP', color: '#0284c7', category: 'Minor Cross' },
      // South Asia / SAARC Money Pairs
      { symbol: 'USDPKR=X', display: 'USD/PKR', name: 'US Dollar / Pakistani Rupee', icon: '₨', color: '#00401a', category: 'Exotics' },
      { symbol: 'USDBDT=X', display: 'USD/BDT', name: 'US Dollar / Bangladeshi Taka', icon: '৳', color: '#006a4e', category: 'Exotics' },
      { symbol: 'USDLKR=X', display: 'USD/LKR', name: 'US Dollar / Sri Lankan Rupee', icon: 'Rs', color: '#8d153a', category: 'Exotics' },
      { symbol: 'USDNPR=X', display: 'USD/NPR', name: 'US Dollar / Nepalese Rupee', icon: 'रु', color: '#dc143c', category: 'Exotics' },
      { symbol: 'PKRINR=X', display: 'PKR/INR', name: 'Pakistani Rupee / Indian Rupee', icon: 'P₹', color: '#00401a', category: 'INR Cross' },
      // Middle East & North Africa (MENA)
      { symbol: 'USDJOD=X', display: 'USD/JOD', name: 'US Dollar / Jordanian Dinar', icon: 'JD', color: '#007a3d', category: 'Exotics' },
      { symbol: 'USDEGP=X', display: 'USD/EGP', name: 'US Dollar / Egyptian Pound', icon: 'E£', color: '#c09300', category: 'Exotics' },
      { symbol: 'USDMAD=X', display: 'USD/MAD', name: 'US Dollar / Moroccan Dirham', icon: 'DH', color: '#c1272d', category: 'Exotics' },
      { symbol: 'USDLBP=X', display: 'USD/LBP', name: 'US Dollar / Lebanese Pound', icon: 'L£', color: '#ed1c24', category: 'Exotics' },
      { symbol: 'OMRINR=X', display: 'OMR/INR', name: 'Omani Rial / Indian Rupee', icon: 'O₹', color: '#ca8a04', category: 'INR Cross' },
      // Sub-Saharan Africa
      { symbol: 'USDNGN=X', display: 'USD/NGN', name: 'US Dollar / Nigerian Naira', icon: '₦', color: '#008751', category: 'Exotics' },
      { symbol: 'USDKES=X', display: 'USD/KES', name: 'US Dollar / Kenyan Shilling', icon: 'Ksh', color: '#990000', category: 'Exotics' },
      { symbol: 'USDGHS=X', display: 'USD/GHS', name: 'US Dollar / Ghanaian Cedi', icon: 'GH₵', color: '#006b3f', category: 'Exotics' },
      { symbol: 'USDTZS=X', display: 'USD/TZS', name: 'US Dollar / Tanzanian Shilling', icon: 'TSh', color: '#1eb53a', category: 'Exotics' },
      { symbol: 'USDUGX=X', display: 'USD/UGX', name: 'US Dollar / Ugandan Shilling', icon: 'USh', color: '#ffcc00', category: 'Exotics' },
      { symbol: 'USDRWF=X', display: 'USD/RWF', name: 'US Dollar / Rwandan Franc', icon: 'RF', color: '#00a1de', category: 'Exotics' },
      { symbol: 'USDZMW=X', display: 'USD/ZMW', name: 'US Dollar / Zambian Kwacha', icon: 'ZK', color: '#198a00', category: 'Exotics' },
      { symbol: 'USDBWP=X', display: 'USD/BWP', name: 'US Dollar / Botswana Pula', icon: 'P', color: '#00cbff', category: 'Exotics' },
      { symbol: 'USDNAD=X', display: 'USD/NAD', name: 'US Dollar / Namibian Dollar', icon: 'N$', color: '#003580', category: 'Exotics' },
      { symbol: 'USDMUR=X', display: 'USD/MUR', name: 'US Dollar / Mauritian Rupee', icon: 'Re', color: '#ea2839', category: 'Exotics' },
      // Eastern Europe & Central Asia
      { symbol: 'USDRON=X', display: 'USD/RON', name: 'US Dollar / Romanian Leu', icon: 'lei', color: '#002b7f', category: 'Exotics' },
      { symbol: 'USDKZT=X', display: 'USD/KZT', name: 'US Dollar / Kazakhstani Tenge', icon: '₸', color: '#00afca', category: 'Exotics' },
      { symbol: 'USDRUB=X', display: 'USD/RUB', name: 'US Dollar / Russian Ruble', icon: '₽', color: '#d52b1e', category: 'Exotics' },
      { symbol: 'USDGEL=X', display: 'USD/GEL', name: 'US Dollar / Georgian Lari', icon: '₾', color: '#ff0000', category: 'Exotics' },
      { symbol: 'USDAMD=X', display: 'USD/AMD', name: 'US Dollar / Armenian Dram', icon: '֏', color: '#d90012', category: 'Exotics' },
      { symbol: 'USDUAH=X', display: 'USD/UAH', name: 'US Dollar / Ukrainian Hryvnia', icon: '₴', color: '#ffd700', category: 'Exotics' },
      // Latin America & Caribbean
      { symbol: 'USDCRC=X', display: 'USD/CRC', name: 'US Dollar / Costa Rican Colon', icon: '₡', color: '#002b7f', category: 'Exotics' },
      { symbol: 'USDUYU=X', display: 'USD/UYU', name: 'US Dollar / Uruguayan Peso', icon: '$U', color: '#0038a8', category: 'Exotics' },
      { symbol: 'USDDOP=X', display: 'USD/DOP', name: 'US Dollar / Dominican Peso', icon: 'RD$', color: '#ce1126', category: 'Exotics' },
      { symbol: 'USDBOB=X', display: 'USD/BOB', name: 'US Dollar / Bolivian Boliviano', icon: 'Bs', color: '#007934', category: 'Exotics' },
      { symbol: 'USDGTQ=X', display: 'USD/GTQ', name: 'US Dollar / Guatemalan Quetzal', icon: 'Q', color: '#4997d0', category: 'Exotics' },
      { symbol: 'USDHNL=X', display: 'USD/HNL', name: 'US Dollar / Honduran Lempira', icon: 'L', color: '#0073cf', category: 'Exotics' },
      { symbol: 'USDNIO=X', display: 'USD/NIO', name: 'US Dollar / Nicaraguan Cordoba', icon: 'C$', color: '#1e40af', category: 'Exotics' },
      { symbol: 'USDPAB=X', display: 'USD/PAB', name: 'US Dollar / Panamanian Balboa', icon: 'B/.', color: '#da121a', category: 'Exotics' },
      { symbol: 'USDBBD=X', display: 'USD/BBD', name: 'US Dollar / Barbadian Dollar', icon: 'Bds$', color: '#00267f', category: 'Exotics' },
      { symbol: 'USDJMD=X', display: 'USD/JMD', name: 'US Dollar / Jamaican Dollar', icon: 'J$', color: '#007749', category: 'Exotics' },
      { symbol: 'USDTTD=X', display: 'USD/TTD', name: 'US Dollar / Trinidad & Tobago Dollar', icon: 'TT$', color: '#ce1126', category: 'Exotics' },
      { symbol: 'USDBZD=X', display: 'USD/BZD', name: 'US Dollar / Belize Dollar', icon: 'BZ$', color: '#003f87', category: 'Exotics' },
      // East & Southeast Asia
      { symbol: 'USDKHR=X', display: 'USD/KHR', name: 'US Dollar / Cambodian Riel', icon: '៛', color: '#032ea1', category: 'Exotics' },
      { symbol: 'USDLAK=X', display: 'USD/LAK', name: 'US Dollar / Lao Kip', icon: '₭', color: '#ce1126', category: 'Exotics' },
      { symbol: 'USDMNT=X', display: 'USD/MNT', name: 'US Dollar / Mongolian Tugrik', icon: '₮', color: '#0066b2', category: 'Exotics' },
      { symbol: 'USDMMK=X', display: 'USD/MMK', name: 'US Dollar / Myanmar Kyat', icon: 'K', color: '#fecb00', category: 'Exotics' },
      // Additional Global INR Crosses
      { symbol: 'HKDINR=X', display: 'HKD/INR', name: 'Hong Kong Dollar / Indian Rupee', icon: 'HK₹', color: '#6d28d9', category: 'INR Cross' },
      { symbol: 'KRWINR=X', display: 'KRW/INR', name: 'South Korean Won / Indian Rupee', icon: '₩₹', color: '#2563eb', category: 'INR Cross' },
      { symbol: 'ZARINR=X', display: 'ZAR/INR', name: 'South African Rand / Indian Rupee', icon: 'Z₹', color: '#ca8a04', category: 'INR Cross' },
      { symbol: 'BRLINR=X', display: 'BRL/INR', name: 'Brazilian Real / Indian Rupee', icon: 'R₹', color: '#15803d', category: 'INR Cross' },
    ];

    // Indian NSE Large/Mid-Cap Equities (82 Verified Live Stocks; legacy Index fallback stays separated into Indices view)
    const INDIA_STOCKS_LIST = [
      { symbol: 'RELIANCE.NS', display: 'RELIANCE', name: 'Reliance Industries Ltd', icon: 'REL', color: '#2563eb', category: 'NSE', sector: 'Energy & Oil' },
      { symbol: 'TCS.NS', display: 'TCS', name: 'Tata Consultancy Services', icon: 'TCS', color: '#0284c7', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'HDFCBANK.NS', display: 'HDFCBANK', name: 'HDFC Bank Ltd', icon: 'HDF', color: '#1d4ed8', category: 'NSE', sector: 'Banking' },
      { symbol: 'INFY.NS', display: 'INFY', name: 'Infosys Ltd', icon: 'INF', color: '#0ea5e9', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'ICICIBANK.NS', display: 'ICICIBANK', name: 'ICICI Bank Ltd', icon: 'ICI', color: '#ea580c', category: 'NSE', sector: 'Banking' },
      { symbol: 'SBIN.NS', display: 'SBIN', name: 'State Bank of India', icon: 'SBI', color: '#16a34a', category: 'NSE', sector: 'Banking' },
      { symbol: 'WIPRO.NS', display: 'WIPRO', name: 'Wipro Limited', icon: 'WIP', color: '#6d28d9', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'MARUTI.NS', display: 'MARUTI', name: 'Maruti Suzuki India Ltd', icon: 'MRT', color: '#2563eb', category: 'NSE', sector: 'Auto' },
      { symbol: 'BHARTIARTL.NS', display: 'AIRTEL', name: 'Bharti Airtel Ltd', icon: 'ART', color: '#dc2626', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'ITC.NS', display: 'ITC', name: 'ITC Limited', icon: 'ITC', color: '#9333ea', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'LT.NS', display: 'L&T', name: 'Larsen & Toubro Ltd', icon: 'LT', color: '#eab308', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'AXISBANK.NS', display: 'AXISBANK', name: 'Axis Bank Ltd', icon: 'AXS', color: '#be123c', category: 'NSE', sector: 'Banking' },
      { symbol: 'KOTAKBANK.NS', display: 'KOTAKBANK', name: 'Kotak Mahindra Bank Ltd', icon: 'KTK', color: '#b91c1c', category: 'NSE', sector: 'Banking' },
      { symbol: 'TATASTEEL.NS', display: 'TATASTEEL', name: 'Tata Steel Limited', icon: 'STL', color: '#0369a1', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'NTPC.NS', display: 'NTPC', name: 'NTPC Limited', icon: 'NTP', color: '#0d9488', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'ADANIGREEN.NS', display: 'ADANIGREEN', name: 'Adani Green Energy Ltd', icon: 'AGL', color: '#10b981', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'BPCL.NS', display: 'BPCL', name: 'Bharat Petroleum Corp', icon: 'BPC', color: '#eab308', category: 'NSE', sector: 'Energy & Oil' },
      { symbol: 'HAVELLS.NS', display: 'HAVELLS', name: 'Havells India Limited', icon: 'HVL', color: '#dc2626', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'AMBUJACEM.NS', display: 'AMBUJACEM', name: 'Ambuja Cements Ltd', icon: 'AMB', color: '#d97706', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'SUNPHARMA.NS', display: 'SUNPHARMA', name: 'Sun Pharma Ind Ltd', icon: 'SUN', color: '#f59e0b', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'HINDUNILVR.NS', display: 'HINDUNILVR', name: 'Hindustan Unilever Ltd', icon: 'HUL', color: '#1d4ed8', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'TITAN.NS', display: 'TITAN', name: 'Titan Company Ltd', icon: 'TTN', color: '#334155', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'BAJFINANCE.NS', display: 'BAJFINANCE', name: 'Bajaj Finance Ltd', icon: 'BFL', color: '#0284c7', category: 'NSE', sector: 'Financials' },
      { symbol: 'ADANIENT.NS', display: 'ADANIENT', name: 'Adani Enterprises Ltd', icon: 'ADE', color: '#2563eb', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'ADANIPORTS.NS', display: 'ADANIPORTS', name: 'Adani Ports & SEZ Ltd', icon: 'ADP', color: '#0369a1', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'ASIANPAINT.NS', display: 'ASIANPAINT', name: 'Asian Paints Ltd', icon: 'APN', color: '#be123c', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'HCLTECH.NS', display: 'HCLTECH', name: 'HCL Technologies Ltd', icon: 'HCL', color: '#1d4ed8', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'ULTRACEMCO.NS', display: 'ULTRACEMCO', name: 'UltraTech Cement Ltd', icon: 'UTC', color: '#d97706', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'POWERGRID.NS', display: 'POWERGRID', name: 'Power Grid Corp of India', icon: 'PWG', color: '#089981', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'COALINDIA.NS', display: 'COALINDIA', name: 'Coal India Ltd', icon: 'CIL', color: '#334155', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'ONGC.NS', display: 'ONGC', name: 'Oil & Natural Gas Corp', icon: 'ONG', color: '#b91c1c', category: 'NSE', sector: 'Energy & Oil' },
      { symbol: 'JSWSTEEL.NS', display: 'JSWSTEEL', name: 'JSW Steel Ltd', icon: 'JSW', color: '#0284c7', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'BAJAJFINSV.NS', display: 'BAJAJFINSV', name: 'Bajaj Finserv Ltd', icon: 'BFS', color: '#2563eb', category: 'NSE', sector: 'Financials' },
      { symbol: 'TECHM.NS', display: 'TECHM', name: 'Tech Mahindra Ltd', icon: 'TCM', color: '#dc2626', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'TMCV.NS', display: 'TATAMOTORS', name: 'Tata Motors Commercial Vehicles', icon: 'TTM', color: '#1e40af', category: 'NSE', sector: 'Auto' },
      { symbol: 'TATAPOWER.NS', display: 'TATAPOWER', name: 'Tata Power Company Ltd', icon: 'TPO', color: '#16a34a', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'ETERNAL.NS', display: 'ETERNAL', name: 'Eternal Ltd (Zomato)', icon: 'ETR', color: '#e11d48', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'TRENT.NS', display: 'TRENT', name: 'Trent Limited (Tata)', icon: 'TRN', color: '#4f46e5', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'HAL.NS', display: 'HAL', name: 'Hindustan Aeronautics Ltd', icon: 'HAL', color: '#0284c7', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'BEL.NS', display: 'BEL', name: 'Bharat Electronics Ltd', icon: 'BEL', color: '#089981', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'JIOFIN.NS', display: 'JIOFIN', name: 'Jio Financial Services', icon: 'JIO', color: '#2563eb', category: 'NSE', sector: 'Financials' },
      { symbol: 'DLF.NS', display: 'DLF', name: 'DLF Limited', icon: 'DLF', color: '#475569', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'IRCTC.NS', display: 'IRCTC', name: 'Indian Railway Catering & Tourism', icon: 'IRC', color: '#0369a1', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'M&M.NS', display: 'M&M', name: 'Mahindra & Mahindra Ltd', icon: 'MM', color: '#dc2626', category: 'NSE', sector: 'Auto' },
      { symbol: 'BAJAJ-AUTO.NS', display: 'BAJAJ-AUTO', name: 'Bajaj Auto Limited', icon: 'BJA', color: '#1d4ed8', category: 'NSE', sector: 'Auto' },
      { symbol: 'HEROMOTOCO.NS', display: 'HEROMOTOCO', name: 'Hero MotoCorp Limited', icon: 'HRO', color: '#b91c1c', category: 'NSE', sector: 'Auto' },
      { symbol: 'EICHERMOT.NS', display: 'EICHERMOT', name: 'Eicher Motors Limited', icon: 'EIC', color: '#334155', category: 'NSE', sector: 'Auto' },
      { symbol: 'DRREDDY.NS', display: 'DRREDDY', name: "Dr. Reddy's Laboratories", icon: 'DRR', color: '#7c3aed', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'CIPLA.NS', display: 'CIPLA', name: 'Cipla Limited', icon: 'CPL', color: '#0284c7', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'DIVISLAB.NS', display: 'DIVISLAB', name: "Divi's Laboratories Ltd", icon: 'DIV', color: '#089981', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'APOLLOHOSP.NS', display: 'APOLLOHOSP', name: 'Apollo Hospitals Enterprise', icon: 'APL', color: '#0369a1', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'HINDALCO.NS', display: 'HINDALCO', name: 'Hindalco Industries Ltd', icon: 'HND', color: '#ea580c', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'VEDL.NS', display: 'VEDL', name: 'Vedanta Limited', icon: 'VED', color: '#16a34a', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'GRASIM.NS', display: 'GRASIM', name: 'Grasim Industries Ltd', icon: 'GRS', color: '#0f766e', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'SHREECEM.NS', display: 'SHREECEM', name: 'Shree Cement Limited', icon: 'SHR', color: '#991b1b', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'INDUSINDBK.NS', display: 'INDUSINDBK', name: 'IndusInd Bank Limited', icon: 'IIB', color: '#9a3412', category: 'NSE', sector: 'Banking' },
      { symbol: 'PNB.NS', display: 'PNB', name: 'Punjab National Bank', icon: 'PNB', color: '#be123c', category: 'NSE', sector: 'Banking' },
      { symbol: 'BANKBARODA.NS', display: 'BANKBARODA', name: 'Bank of Baroda', icon: 'BOB', color: '#f97316', category: 'NSE', sector: 'Banking' },
      { symbol: 'CANBK.NS', display: 'CANBK', name: 'Canara Bank', icon: 'CNB', color: '#0284c7', category: 'NSE', sector: 'Banking' },
      { symbol: 'PFC.NS', display: 'PFC', name: 'Power Finance Corporation', icon: 'PFC', color: '#1e40af', category: 'NSE', sector: 'Financials' },
      { symbol: 'RECLTD.NS', display: 'RECLTD', name: 'REC Limited', icon: 'REC', color: '#0d9488', category: 'NSE', sector: 'Financials' },
      { symbol: 'IRFC.NS', display: 'IRFC', name: 'Indian Railway Finance Corp', icon: 'IRF', color: '#2563eb', category: 'NSE', sector: 'Financials' },
      { symbol: 'RVNL.NS', display: 'RVNL', name: 'Rail Vikas Nigam Ltd', icon: 'RVN', color: '#0369a1', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'MAZDOCK.NS', display: 'MAZDOCK', name: 'Mazagon Dock Shipbuilders', icon: 'MZD', color: '#1d4ed8', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'COCHINSHIP.NS', display: 'COCHINSHIP', name: 'Cochin Shipyard Limited', icon: 'CSL', color: '#0284c7', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'SIEMENS.NS', display: 'SIEMENS', name: 'Siemens Limited India', icon: 'SIE', color: '#0d9488', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'ABB.NS', display: 'ABB', name: 'ABB India Limited', icon: 'ABB', color: '#dc2626', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'BHEL.NS', display: 'BHEL', name: 'Bharat Heavy Electricals', icon: 'BHL', color: '#0369a1', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'GAIL.NS', display: 'GAIL', name: 'GAIL (India) Limited', icon: 'GAL', color: '#eab308', category: 'NSE', sector: 'Energy & Oil' },
      { symbol: 'IOC.NS', display: 'IOC', name: 'Indian Oil Corporation', icon: 'IOC', color: '#ea580c', category: 'NSE', sector: 'Energy & Oil' },
      { symbol: 'PIDILITIND.NS', display: 'PIDILITIND', name: 'Pidilite Industries Ltd', icon: 'PID', color: '#0284c7', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'DMART.NS', display: 'DMART', name: 'Avenue Supermarts (DMart)', icon: 'DMT', color: '#16a34a', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'NESTLEIND.NS', display: 'NESTLEIND', name: 'Nestle India Limited', icon: 'NST', color: '#475569', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'BRITANNIA.NS', display: 'BRITANNIA', name: 'Britannia Industries Ltd', icon: 'BRT', color: '#dc2626', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'VBL.NS', display: 'VBL', name: 'Varun Beverages Limited', icon: 'VBL', color: '#2563eb', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'DIXON.NS', display: 'DIXON', name: 'Dixon Technologies (India)', icon: 'DIX', color: '#4f46e5', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'POLYCAB.NS', display: 'POLYCAB', name: 'Polycab India Limited', icon: 'PLY', color: '#dc2626', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'PERSISTENT.NS', display: 'PERSISTENT', name: 'Persistent Systems Ltd', icon: 'PRS', color: '#ea580c', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'INDIGO.NS', display: 'INDIGO', name: 'InterGlobe Aviation (IndiGo)', icon: '6E', color: '#1d4ed8', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'SUZLON.NS', display: 'SUZLON', name: 'Suzlon Energy Limited', icon: 'SUZ', color: '#089981', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'PAYTM.NS', display: 'PAYTM', name: 'One 97 Communications (Paytm)', icon: 'PYT', color: '#0ea5e9', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'PERSISTENT.NS', display: 'PERSISTENT', name: 'Persistent Systems Ltd', icon: 'PRS', color: '#ea580c', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'INDIGO.NS', display: 'INDIGO', name: 'InterGlobe Aviation (IndiGo)', icon: '6E', color: '#1d4ed8', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'SUZLON.NS', display: 'SUZLON', name: 'Suzlon Energy Limited', icon: 'SUZ', color: '#089981', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'PAYTM.NS', display: 'PAYTM', name: 'One 97 Communications (Paytm)', icon: 'PYT', color: '#0ea5e9', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'POLICYBZR.NS', display: 'POLICYBZR', name: 'PB Fintech (Policybazaar)', icon: 'PBF', color: '#2563eb', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: '^NSEI', display: 'NIFTY 50', name: 'NSE NIFTY 50 Index', icon: '50', color: '#1e2a78', category: 'Index' },
      { symbol: '^NSEBANK', display: 'BANK NIFTY', name: 'NSE Bank Nifty Index', icon: 'BNK', color: '#089981', category: 'Index' },
      { symbol: '^BSESN', display: 'SENSEX', name: 'BSE SENSEX 30 Index', icon: 'BSE', color: '#2563eb', category: 'Index' },
      { symbol: '^GSPC', display: 'S&P 500', name: 'S&P 500 Index', icon: '500', color: '#dc2626', category: 'Global Index' },
      { symbol: '^IXIC', display: 'NASDAQ', name: 'Nasdaq Composite', icon: 'NDX', color: '#0284c7', category: 'Global Index' },
      { symbol: '^N225', display: 'JAPAN 225', name: 'Nikkei 225 Index', icon: '225', color: '#1e40af', category: 'Global Index' },
      { symbol: '^FTSE', display: 'FTSE 100', name: 'UK FTSE 100 Index', icon: '100', color: '#0369a1', category: 'Global Index' },
      { symbol: '^CNXFIN', display: 'FINNIFTY', name: 'Nifty Financial Services Index', icon: 'FIN', color: '#0284c7', category: 'Index' },
      { symbol: '^CNXIT', display: 'NIFTY IT', name: 'Nifty IT Sector Index', icon: 'NIT', color: '#6366f1', category: 'Index' },
      { symbol: '^CNXAUTO', display: 'NIFTY AUTO', name: 'Nifty Auto Sector Index', icon: 'AUT', color: '#ea580c', category: 'Index' },
      { symbol: '^CNXPHARMA', display: 'NIFTY PHARMA', name: 'Nifty Pharma Sector Index', icon: 'PHM', color: '#16a34a', category: 'Index' },
      { symbol: '^CNXFMCG', display: 'NIFTY FMCG', name: 'Nifty FMCG Sector Index', icon: 'FMC', color: '#9333ea', category: 'Index' },
      { symbol: '^NSEMDCP50', display: 'MIDCAP 50', name: 'Nifty Midcap 50 Index', icon: 'MID', color: '#0d9488', category: 'Index' },
      { symbol: 'ZOMATO.NS', display: 'ZOMATO', name: 'Zomato Limited', icon: 'ZOM', color: '#cb202d', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'JIOFIN.NS', display: 'JIOFIN', name: 'Jio Financial Services Ltd', icon: 'JIO', color: '#0f3c85', category: 'NSE', sector: 'Banking' },
      { symbol: 'FEDERALBNK.NS', display: 'FEDERALBNK', name: 'Federal Bank Ltd', icon: 'FED', color: '#004c8f', category: 'NSE', sector: 'Banking' },
      { symbol: 'IDFCFIRSTB.NS', display: 'IDFCFIRSTB', name: 'IDFC FIRST Bank Ltd', icon: 'IDF', color: '#9d1d27', category: 'NSE', sector: 'Banking' },
      { symbol: 'GODREJPROP.NS', display: 'GODREJPROP', name: 'Godrej Properties Ltd', icon: 'GPL', color: '#16a34a', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'IREDA.NS', display: 'IREDA', name: 'Indian Renewable Energy Dev', icon: 'IRE', color: '#0284c7', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'SHRIRAMFIN.NS', display: 'SHRIRAMFIN', name: 'Shriram Finance Ltd', icon: 'SHR', color: '#ea580c', category: 'NSE', sector: 'Banking' },
      { symbol: 'LTTS.NS', display: 'LTTS', name: 'L&T Technology Services', icon: 'LTS', color: '#2563eb', category: 'NSE', sector: 'IT & Tech' },
      { symbol: 'UNITDSPR.NS', display: 'MCDOWELL-N', name: 'United Spirits Ltd', icon: 'USL', color: '#b91c1c', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'INDHOTEL.NS', display: 'INDHOTEL', name: 'The Indian Hotels Co Ltd', icon: 'IHC', color: '#ca8a04', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'ASHOKLEY.NS', display: 'ASHOKLEY', name: 'Ashok Leyland Ltd', icon: 'AL', color: '#2563eb', category: 'NSE', sector: 'Auto' },
      { symbol: 'EXIDEIND.NS', display: 'EXIDEIND', name: 'Exide Industries Ltd', icon: 'EXI', color: '#dc2626', category: 'NSE', sector: 'Auto' },
      { symbol: 'BALKRISIND.NS', display: 'BALKRISIND', name: 'Balkrishna Industries Ltd', icon: 'BKT', color: '#475569', category: 'NSE', sector: 'Auto' },
      { symbol: 'MRF.NS', display: 'MRF', name: 'MRF Limited', icon: 'MRF', color: '#dc2626', category: 'NSE', sector: 'Auto' },
      { symbol: 'LICI.NS', display: 'LICI', name: 'Life Insurance Corp of India', icon: 'LIC', color: '#0369a1', category: 'NSE', sector: 'Banking' },
      { symbol: 'SBILIFE.NS', display: 'SBILIFE', name: 'SBI Life Insurance Co Ltd', icon: 'SLI', color: '#16a34a', category: 'NSE', sector: 'Banking' },
      { symbol: 'HDFCLIFE.NS', display: 'HDFCLIFE', name: 'HDFC Life Insurance Co Ltd', icon: 'HLI', color: '#dc2626', category: 'NSE', sector: 'Banking' },
      { symbol: 'ICICIPRULI.NS', display: 'ICICIPRULI', name: 'ICICI Prudential Life Ins', icon: 'IPR', color: '#ea580c', category: 'NSE', sector: 'Banking' },
      { symbol: 'ICICIGI.NS', display: 'ICICIGI', name: 'ICICI Lombard General Ins', icon: 'IGI', color: '#c2410c', category: 'NSE', sector: 'Banking' },
      { symbol: 'MCX.NS', display: 'MCX', name: 'Multi Commodity Exchange of India', icon: 'MCX', color: '#be123c', category: 'NSE', sector: 'Banking' },
      { symbol: 'BSE.NS', display: 'BSE', name: 'BSE Limited', icon: 'BSE', color: '#2563eb', category: 'NSE', sector: 'Banking' },
      { symbol: 'CDSL.NS', display: 'CDSL', name: 'Central Depository Services', icon: 'CDS', color: '#0284c7', category: 'NSE', sector: 'Banking' },
      { symbol: 'CAMS.NS', display: 'CAMS', name: 'Computer Age Management Svcs', icon: 'CAM', color: '#089981', category: 'NSE', sector: 'Banking' },
      { symbol: 'NHPC.NS', display: 'NHPC', name: 'NHPC Limited', icon: 'NHP', color: '#0d9488', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'SJVN.NS', display: 'SJVN', name: 'SJVN Limited', icon: 'SJV', color: '#10b981', category: 'NSE', sector: 'Energy & Power' },
      { symbol: 'IOB.NS', display: 'IOB', name: 'Indian Overseas Bank', icon: 'IOB', color: '#1e40af', category: 'NSE', sector: 'Banking' },
      { symbol: 'UCOBANK.NS', display: 'UCOBANK', name: 'UCO Bank', icon: 'UCO', color: '#0369a1', category: 'NSE', sector: 'Banking' },
      { symbol: 'MAHABANK.NS', display: 'MAHABANK', name: 'Bank of Maharashtra', icon: 'BOM', color: '#15803d', category: 'NSE', sector: 'Banking' },
      { symbol: 'CENTRALBK.NS', display: 'CENTRALBK', name: 'Central Bank of India', icon: 'CBO', color: '#b45309', category: 'NSE', sector: 'Banking' },
      { symbol: 'INDIANB.NS', display: 'INDIANB', name: 'Indian Bank', icon: 'INB', color: '#1d4ed8', category: 'NSE', sector: 'Banking' },
      { symbol: 'UNIONBANK.NS', display: 'UNIONBANK', name: 'Union Bank of India', icon: 'UBI', color: '#b91c1c', category: 'NSE', sector: 'Banking' },
      { symbol: 'HINDZINC.NS', display: 'HINDZINC', name: 'Hindustan Zinc Limited', icon: 'HZL', color: '#475569', category: 'NSE', sector: 'Metals & Cement' },
      { symbol: 'LUPIN.NS', display: 'LUPIN', name: 'Lupin Limited', icon: 'LUP', color: '#ca8a04', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'AUROPHARMA.NS', display: 'AUROPHARMA', name: 'Aurobindo Pharma Ltd', icon: 'APL', color: '#ea580c', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'BIOCON.NS', display: 'BIOCON', name: 'Biocon Limited', icon: 'BIO', color: '#0284c7', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'ALKEM.NS', display: 'ALKEM', name: 'Alkem Laboratories Ltd', icon: 'ALK', color: '#2563eb', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'TORNTPHARM.NS', display: 'TORNTPHARM', name: 'Torrent Pharmaceuticals Ltd', icon: 'TOR', color: '#089981', category: 'NSE', sector: 'Pharma & Health' },
      { symbol: 'MANAPPURAM.NS', display: 'MANAPPURAM', name: 'Manappuram Finance Ltd', icon: 'MAN', color: '#eab308', category: 'NSE', sector: 'Banking' },
      { symbol: 'POONAWALLA.NS', display: 'POONAWALLA', name: 'Poonawalla Fincorp Ltd', icon: 'PFL', color: '#1d4ed8', category: 'NSE', sector: 'Banking' },
      { symbol: 'ABCAPITAL.NS', display: 'ABCAPITAL', name: 'Aditya Birla Capital Ltd', icon: 'ABC', color: '#dc2626', category: 'NSE', sector: 'Banking' },
      { symbol: 'MFSL.NS', display: 'MFSL', name: 'Max Financial Services Ltd', icon: 'MFS', color: '#c2410c', category: 'NSE', sector: 'Banking' },
      { symbol: 'GRSE.NS', display: 'GRSE', name: 'Garden Reach Shipbuilders', icon: 'GRS', color: '#0369a1', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'BOSCHLTD.NS', display: 'BOSCHLTD', name: 'Bosch Limited', icon: 'BOS', color: '#dc2626', category: 'NSE', sector: 'Auto' },
      { symbol: 'CUMMINSIND.NS', display: 'CUMMINSIND', name: 'Cummins India Limited', icon: 'CMI', color: '#b91c1c', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'TATACOMM.NS', display: 'TATACOMM', name: 'Tata Communications Ltd', icon: 'TCL', color: '#2563eb', category: 'NSE', sector: 'Telecom & New Age' },
      { symbol: 'VOLTAS.NS', display: 'VOLTAS', name: 'Voltas Limited', icon: 'VOL', color: '#0284c7', category: 'NSE', sector: 'FMCG & Consumer' },
      { symbol: 'BLUEDART.NS', display: 'BLUEDART', name: 'Blue Dart Express Ltd', icon: 'BDE', color: '#d97706', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'DELHIVERY.NS', display: 'DELHIVERY', name: 'Delhivery Limited', icon: 'DLV', color: '#dc2626', category: 'NSE', sector: 'Defence & Infra' },
      { symbol: 'NYKAA.NS', display: 'NYKAA', name: 'FSN E-Commerce (Nykaa)', icon: 'NYK', color: '#ec4899', category: 'NSE', sector: 'Telecom & New Age' },
    ];

    // US Stocks Only (74 Pure NASDAQ / NYSE Equities — Zero ETFs)
    const US_STOCKS_LIST = [
      { symbol: 'AAPL', display: 'AAPL', name: 'Apple Inc.', icon: 'AA', color: '#334155', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'MSFT', display: 'MSFT', name: 'Microsoft Corporation', icon: 'MS', color: '#0284c7', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'NVDA', display: 'NVDA', name: 'NVIDIA Corporation', icon: 'NV', color: '#76b900', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'AMZN', display: 'AMZN', name: 'Amazon.com Inc.', icon: 'AZ', color: '#f59e0b', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'GOOGL', display: 'GOOGL', name: 'Alphabet Inc. (Google)', icon: 'GO', color: '#2563eb', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'META', display: 'META', name: 'Meta Platforms Inc.', icon: 'MT', color: '#0668e1', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'TSLA', display: 'TSLA', name: 'Tesla Inc.', icon: 'TS', color: '#dc2626', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'BRK-B', display: 'BRK.B', name: 'Berkshire Hathaway Inc.', icon: 'BR', color: '#1e3a8a', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'AVGO', display: 'AVGO', name: 'Broadcom Inc.', icon: 'AV', color: '#cc092f', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'TSM', display: 'TSM', name: 'Taiwan Semiconductor (ADR)', icon: 'TS', color: '#b91c1c', category: 'NYSE', sector: 'Semiconductors & AI' },
      { symbol: 'LLY', display: 'LLY', name: 'Eli Lilly & Company', icon: 'LL', color: '#dc2626', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'WMT', display: 'WMT', name: 'Walmart Inc.', icon: 'WM', color: '#0071ce', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'JPM', display: 'JPM', name: 'JPMorgan Chase & Co.', icon: 'JP', color: '#1e293b', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'V', display: 'V', name: 'Visa Inc.', icon: 'V', color: '#1a1f71', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'MA', display: 'MA', name: 'Mastercard Incorporated', icon: 'MA', color: '#eb001b', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'UNH', display: 'UNH', name: 'UnitedHealth Group Inc.', icon: 'UH', color: '#0284c7', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'XOM', display: 'XOM', name: 'Exxon Mobil Corporation', icon: 'XO', color: '#dc2626', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'COST', display: 'COST', name: 'Costco Wholesale Corp.', icon: 'CS', color: '#e11d48', category: 'NASDAQ', sector: 'Consumer & Retail' },
      { symbol: 'HD', display: 'HD', name: 'The Home Depot Inc.', icon: 'HD', color: '#f96302', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'PG', display: 'PG', name: 'Procter & Gamble Co.', icon: 'PG', color: '#003da5', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'NFLX', display: 'NFLX', name: 'Netflix Inc.', icon: 'NF', color: '#e50914', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'AMD', display: 'AMD', name: 'Advanced Micro Devices', icon: 'AM', color: '#ed1c24', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'INTC', display: 'INTC', name: 'Intel Corporation', icon: 'IN', color: '#0071c5', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'QCOM', display: 'QCOM', name: 'Qualcomm Incorporated', icon: 'QC', color: '#3253dc', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'MU', display: 'MU', name: 'Micron Technology Inc.', icon: 'MU', color: '#0284c7', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'CRM', display: 'CRM', name: 'Salesforce Inc.', icon: 'CR', color: '#00a1e0', category: 'NYSE', sector: 'Enterprise Software' },
      { symbol: 'ORCL', display: 'ORCL', name: 'Oracle Corporation', icon: 'OR', color: '#c74634', category: 'NYSE', sector: 'Enterprise Software' },
      { symbol: 'ADBE', display: 'ADBE', name: 'Adobe Inc.', icon: 'AD', color: '#ff0000', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'PLTR', display: 'PLTR', name: 'Palantir Technologies', icon: 'PL', color: '#1e293b', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'COIN', display: 'COIN', name: 'Coinbase Global Inc.', icon: 'CN', color: '#0052ff', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'MSTR', display: 'MSTR', name: 'Strategy (MicroStrategy)', icon: 'MS', color: '#d9232e', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'PYPL', display: 'PYPL', name: 'PayPal Holdings Inc.', icon: 'PP', color: '#003087', category: 'NASDAQ', sector: 'Finance & Fintech' },
      { symbol: 'DIS', display: 'DIS', name: 'Walt Disney Company', icon: 'DS', color: '#113ccf', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'BA', display: 'BA', name: 'The Boeing Company', icon: 'BA', color: '#0039a6', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'UBER', display: 'UBER', name: 'Uber Technologies Inc.', icon: 'UB', color: '#1e293b', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'JNJ', display: 'JNJ', name: 'Johnson & Johnson', icon: 'JNJ', color: '#d52b1e', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'ABBV', display: 'ABBV', name: 'AbbVie Inc.', icon: 'ABV', color: '#071d49', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'MRK', display: 'MRK', name: 'Merck & Co. Inc.', icon: 'MRK', color: '#00857c', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'PFE', display: 'PFE', name: 'Pfizer Inc.', icon: 'PFE', color: '#0093d0', category: 'NYSE', sector: 'Healthcare & Pharma' },
      { symbol: 'CVX', display: 'CVX', name: 'Chevron Corporation', icon: 'CVX', color: '#0066b2', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'COP', display: 'COP', name: 'ConocoPhillips', icon: 'COP', color: '#c8102e', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'KO', display: 'KO', name: 'The Coca-Cola Company', icon: 'KO', color: '#f40009', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'PEP', display: 'PEP', name: 'PepsiCo Inc.', icon: 'PEP', color: '#004b93', category: 'NASDAQ', sector: 'Consumer & Retail' },
      { symbol: 'MCD', display: 'MCD', name: "McDonald's Corporation", icon: 'MCD', color: '#da291c', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'SBUX', display: 'SBUX', name: 'Starbucks Corporation', icon: 'SBX', color: '#00704a', category: 'NASDAQ', sector: 'Consumer & Retail' },
      { symbol: 'NKE', display: 'NKE', name: 'NIKE Inc.', icon: 'NKE', color: '#334155', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'LMT', display: 'LMT', name: 'Lockheed Martin Corp.', icon: 'LMT', color: '#1e3a8a', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'RTX', display: 'RTX', name: 'RTX Corporation', icon: 'RTX', color: '#475569', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'CAT', display: 'CAT', name: 'Caterpillar Inc.', icon: 'CAT', color: '#eab308', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'DE', display: 'DE', name: 'Deere & Company', icon: 'DE', color: '#367c2b', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'GE', display: 'GE', name: 'GE Aerospace', icon: 'GE', color: '#0284c7', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'GS', display: 'GS', name: 'Goldman Sachs Group', icon: 'GS', color: '#6b9cd2', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'MS', display: 'MS', name: 'Morgan Stanley', icon: 'MS', color: '#002b49', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'BAC', display: 'BAC', name: 'Bank of America Corp.', icon: 'BAC', color: '#012169', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'WFC', display: 'WFC', name: 'Wells Fargo & Company', icon: 'WFC', color: '#d71e28', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'BLK', display: 'BLK', name: 'BlackRock Inc.', icon: 'BLK', color: '#1e293b', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'PANW', display: 'PANW', name: 'Palo Alto Networks', icon: 'PAN', color: '#f04e23', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'CRWD', display: 'CRWD', name: 'CrowdStrike Holdings', icon: 'CRW', color: '#e01e5a', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'SNOW', display: 'SNOW', name: 'Snowflake Inc.', icon: 'SNW', color: '#29b5e8', category: 'NYSE', sector: 'Enterprise Software' },
      { symbol: 'NOW', display: 'NOW', name: 'ServiceNow Inc.', icon: 'NOW', color: '#293e40', category: 'NYSE', sector: 'Enterprise Software' },
      { symbol: 'INTU', display: 'INTU', name: 'Intuit Inc.', icon: 'INT', color: '#0077c5', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'TXN', display: 'TXN', name: 'Texas Instruments Inc.', icon: 'TXN', color: '#cc0000', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'AMAT', display: 'AMAT', name: 'Applied Materials Inc.', icon: 'AMA', color: '#0284c7', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'LRCX', display: 'LRCX', name: 'Lam Research Corp.', icon: 'LRC', color: '#0369a1', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'KLAC', display: 'KLAC', name: 'KLA Corporation', icon: 'KLA', color: '#1d4ed8', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'ARM', display: 'ARM', name: 'Arm Holdings plc', icon: 'ARM', color: '#0091bd', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'SMCI', display: 'SMCI', name: 'Super Micro Computer', icon: 'SMC', color: '#16a34a', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'MRVL', display: 'MRVL', name: 'Marvell Technology', icon: 'MRV', color: '#b91c1c', category: 'NASDAQ', sector: 'Semiconductors & AI' },
      { symbol: 'SHOP', display: 'SHOP', name: 'Shopify Inc.', icon: 'SHP', color: '#95bf47', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'XYZ', display: 'XYZ', name: 'Block Inc. (Square)', icon: 'XYZ', color: '#1e293b', category: 'NYSE', sector: 'Finance & Fintech' },
      { symbol: 'HOOD', display: 'HOOD', name: 'Robinhood Markets Inc.', icon: 'HD', color: '#00c805', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'RIVN', display: 'RIVN', name: 'Rivian Automotive Inc.', icon: 'RIV', color: '#eab308', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'MARA', display: 'MARA', name: 'MARA Holdings Inc.', icon: 'MAR', color: '#d97706', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
            { symbol: 'RIOT', display: 'RIOT', name: 'Riot Platforms Inc.', icon: 'RIO', color: '#dc2626', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'NET', display: 'NET', name: 'Cloudflare Inc.', icon: 'NET', color: '#f38020', category: 'NYSE', sector: 'Enterprise Software' },
      { symbol: 'ROKU', display: 'ROKU', name: 'Roku Inc.', icon: 'RK', color: '#662d91', category: 'NASDAQ', sector: 'Big Tech & Cloud' },
      { symbol: 'RBLX', display: 'RBLX', name: 'Roblox Corporation', icon: 'RB', color: '#e2231a', category: 'NYSE', sector: 'Big Tech & Cloud' },
      { symbol: 'SOFI', display: 'SOFI', name: 'SoFi Technologies Inc.', icon: 'SF', color: '#00a3e0', category: 'NASDAQ', sector: 'Finance & Fintech' },
      { symbol: 'CLSK', display: 'CLSK', name: 'CleanSpark Inc.', icon: 'CS', color: '#00875a', category: 'NASDAQ', sector: 'EV, Crypto & High-Beta' },
      { symbol: 'DELL', display: 'DELL', name: 'Dell Technologies Inc.', icon: 'DEL', color: '#007db8', category: 'NYSE', sector: 'Big Tech & Cloud' },
      { symbol: 'HPQ', display: 'HPQ', name: 'HP Inc.', icon: 'HP', color: '#0096d6', category: 'NYSE', sector: 'Big Tech & Cloud' },
      { symbol: 'WDAY', display: 'WDAY', name: 'Workday Inc.', icon: 'WD', color: '#e28225', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'TEAM', display: 'TEAM', name: 'Atlassian Corporation', icon: 'TM', color: '#0052cc', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'DDOG', display: 'DDOG', name: 'Datadog Inc.', icon: 'DD', color: '#632ca6', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'ZS', display: 'ZS', name: 'Zscaler Inc.', icon: 'ZS', color: '#0077b6', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'MDB', display: 'MDB', name: 'MongoDB Inc.', icon: 'MD', color: '#00ed64', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'TTD', display: 'TTD', name: 'The Trade Desk Inc.', icon: 'TD', color: '#00843d', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'APP', display: 'APP', name: 'AppLovin Corporation', icon: 'APP', color: '#e11d48', category: 'NASDAQ', sector: 'Enterprise Software' },
      { symbol: 'AFRM', display: 'AFRM', name: 'Affirm Holdings Inc.', icon: 'AF', color: '#0052ff', category: 'NASDAQ', sector: 'Finance & Fintech' },
      { symbol: 'UPST', display: 'UPST', name: 'Upstart Holdings Inc.', icon: 'UP', color: '#00b4d8', category: 'NASDAQ', sector: 'Finance & Fintech' },
      { symbol: 'DKNG', display: 'DKNG', name: 'DraftKings Inc.', icon: 'DK', color: '#53a635', category: 'NASDAQ', sector: 'Consumer & Retail' },
      { symbol: 'PENN', display: 'PENN', name: 'PENN Entertainment Inc.', icon: 'PN', color: '#1e3a8a', category: 'NASDAQ', sector: 'Consumer & Retail' },
      { symbol: 'NCLH', display: 'NCLH', name: 'Norwegian Cruise Line', icon: 'NC', color: '#0284c7', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'RCL', display: 'RCL', name: 'Royal Caribbean Cruises', icon: 'RC', color: '#002f6c', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'CCL', display: 'CCL', name: 'Carnival Corporation', icon: 'CC', color: '#c8102e', category: 'NYSE', sector: 'Consumer & Retail' },
      { symbol: 'UAL', display: 'UAL', name: 'United Airlines Holdings', icon: 'UA', color: '#002244', category: 'NASDAQ', sector: 'Energy & Industrials' },
      { symbol: 'DAL', display: 'DAL', name: 'Delta Air Lines Inc.', icon: 'DL', color: '#e01933', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'AAL', display: 'AAL', name: 'American Airlines Group', icon: 'AA', color: '#0078d2', category: 'NASDAQ', sector: 'Energy & Industrials' },
      { symbol: 'LUV', display: 'LUV', name: 'Southwest Airlines Co.', icon: 'SW', color: '#304ba2', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'FDX', display: 'FDX', name: 'FedEx Corporation', icon: 'FDX', color: '#4d148c', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'UPS', display: 'UPS', name: 'United Parcel Service', icon: 'UPS', color: '#351c15', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'HON', display: 'HON', name: 'Honeywell International', icon: 'HON', color: '#de1a1a', category: 'NASDAQ', sector: 'Energy & Industrials' },
      { symbol: 'NOC', display: 'NOC', name: 'Northrop Grumman Corp.', icon: 'NOC', color: '#002d62', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'GD', display: 'GD', name: 'General Dynamics Corp.', icon: 'GD', color: '#1d4ed8', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'VLO', display: 'VLO', name: 'Valero Energy Corp.', icon: 'VLO', color: '#007833', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'MPC', display: 'MPC', name: 'Marathon Petroleum Corp.', icon: 'MPC', color: '#003366', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'PSX', display: 'PSX', name: 'Phillips 66', icon: 'PSX', color: '#be123c', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'OXY', display: 'OXY', name: 'Occidental Petroleum Corp.', icon: 'OXY', color: '#ca8a04', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'SLB', display: 'SLB', name: 'SLB (Schlumberger N.V.)', icon: 'SLB', color: '#001489', category: 'NYSE', sector: 'Energy & Industrials' },
      { symbol: 'BKR', display: 'BKR', name: 'Baker Hughes Company', icon: 'BKR', color: '#0284c7', category: 'NASDAQ', sector: 'Energy & Industrials' },
      { symbol: 'KMI', display: 'KMI', name: 'Kinder Morgan Inc.', icon: 'KMI', color: '#16a34a', category: 'NYSE', sector: 'Energy & Industrials' }
    ];

    // World Stocks (34 Global Blue-Chips: Europe, UK, Japan, HK/TW/KR, Australia, Canada)
    const WORLD_STOCKS_LIST = [
      { symbol: 'ASML.AS', display: 'ASML', name: 'ASML Holding NV (Amsterdam)', icon: 'ASM', color: '#0284c7', category: 'Euronext', sector: 'Europe' },
      { symbol: 'MC.PA', display: 'LVMH', name: 'LVMH Moet Hennessy (Paris)', icon: 'MC', color: '#1e293b', category: 'Paris', sector: 'Europe' },
      { symbol: 'SAP.DE', display: 'SAP', name: 'SAP SE (Frankfurt)', icon: 'SAP', color: '#008fd3', category: 'XETRA', sector: 'Europe' },
      { symbol: 'SIE.DE', display: 'SIEMENS', name: 'Siemens AG (Frankfurt)', icon: 'SIE', color: '#009999', category: 'XETRA', sector: 'Europe' },
      { symbol: 'ALV.DE', display: 'ALLIANZ', name: 'Allianz SE (Frankfurt)', icon: 'ALV', color: '#003781', category: 'XETRA', sector: 'Europe' },
      { symbol: 'AIR.PA', display: 'AIRBUS', name: 'Airbus SE (Paris)', icon: 'AIR', color: '#00205b', category: 'Paris', sector: 'Europe' },
      { symbol: 'OR.PA', display: 'LOREAL', name: "L'Oreal SA (Paris)", icon: 'OR', color: '#475569', category: 'Paris', sector: 'Europe' },
      { symbol: 'TTE.PA', display: 'TOTAL', name: 'TotalEnergies SE (Paris)', icon: 'TTE', color: '#ed1c24', category: 'Paris', sector: 'Europe' },
      { symbol: 'NESN.SW', display: 'NESTLE', name: 'Nestle SA (Zurich)', icon: 'NES', color: '#0369a1', category: 'SIX Swiss', sector: 'Europe' },
      { symbol: 'NOVN.SW', display: 'NOVARTIS', name: 'Novartis AG (Zurich)', icon: 'NOV', color: '#e65100', category: 'SIX Swiss', sector: 'Europe' },
      { symbol: 'NOVO-B.CO', display: 'NOVO-B', name: 'Novo Nordisk A/S (Copenhagen)', icon: 'NVO', color: '#001965', category: 'OMX', sector: 'Europe' },
      { symbol: 'SHEL.L', display: 'SHEL', name: 'Shell plc (London)', icon: 'SHL', color: '#dd1d21', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'AZN.L', display: 'AZN', name: 'AstraZeneca plc (London)', icon: 'AZN', color: '#830051', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'HSBA.L', display: 'HSBA', name: 'HSBC Holdings plc (London)', icon: 'HSB', color: '#db0011', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'ULVR.L', display: 'ULVR', name: 'Unilever plc (London)', icon: 'ULV', color: '#1f36c7', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'BP.L', display: 'BP', name: 'BP plc (London)', icon: 'BP', color: '#009900', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'RIO.L', display: 'RIO', name: 'Rio Tinto plc (London)', icon: 'RIO', color: '#991b1b', category: 'LSE', sector: 'United Kingdom' },
      { symbol: 'BARC.L', display: 'BARC', name: 'Barclays plc (London)', icon: 'BAR', color: '#00aeef', category: 'LSE', sector: 'United Kingdom' },
      { symbol: '7203.T', display: 'TOYOTA', name: 'Toyota Motor Corp (Tokyo)', icon: 'TYT', color: '#eb0a1e', category: 'Tokyo', sector: 'Japan' },
      { symbol: '6758.T', display: 'SONY', name: 'Sony Group Corp (Tokyo)', icon: 'SNY', color: '#1e293b', category: 'Tokyo', sector: 'Japan' },
      { symbol: '9984.T', display: 'SOFTBANK', name: 'SoftBank Group (Tokyo)', icon: 'SBG', color: '#64748b', category: 'Tokyo', sector: 'Japan' },
      { symbol: '6861.T', display: 'KEYENCE', name: 'Keyence Corp (Tokyo)', icon: 'KEY', color: '#cc0000', category: 'Tokyo', sector: 'Japan' },
      { symbol: '8306.T', display: 'MUFG', name: 'Mitsubishi UFJ Financial (Tokyo)', icon: 'MUF', color: '#b91c1c', category: 'Tokyo', sector: 'Japan' },
      { symbol: '0700.HK', display: 'TENCENT', name: 'Tencent Holdings (HKEX)', icon: '070', color: '#0284c7', category: 'HKEX', sector: 'Asia-Pacific' },
      { symbol: '9988.HK', display: 'ALIBABA', name: 'Alibaba Group (HKEX)', icon: 'BAB', color: '#ff6a00', category: 'HKEX', sector: 'Asia-Pacific' },
      { symbol: '3690.HK', display: 'MEITUAN', name: 'Meituan (HKEX)', icon: '369', color: '#eab308', category: 'HKEX', sector: 'Asia-Pacific' },
      { symbol: '1211.HK', display: 'BYD', name: 'BYD Company Ltd (HKEX)', icon: 'BYD', color: '#dc2626', category: 'HKEX', sector: 'Asia-Pacific' },
      { symbol: '2330.TW', display: 'TSMC.TW', name: 'Taiwan Semiconductor (TWSE)', icon: '233', color: '#b91c1c', category: 'TWSE', sector: 'Asia-Pacific' },
      { symbol: '005930.KS', display: 'SAMSUNG', name: 'Samsung Electronics (KRX)', icon: 'SAM', color: '#1428a0', category: 'KRX', sector: 'Asia-Pacific' },
      { symbol: '000660.KS', display: 'SK HYNIX', name: 'SK hynix Inc. (KRX)', icon: 'SKH', color: '#ea580c', category: 'KRX', sector: 'Asia-Pacific' },
      { symbol: 'BHP.AX', display: 'BHP', name: 'BHP Group Limited (ASX)', icon: 'BHP', color: '#e65100', category: 'ASX', sector: 'Australia & Canada' },
      { symbol: 'CBA.AX', display: 'CBA', name: 'Commonwealth Bank (ASX)', icon: 'CBA', color: '#ca8a04', category: 'ASX', sector: 'Australia & Canada' },
      { symbol: 'SHOP.TO', display: 'SHOP.TO', name: 'Shopify Inc. (Toronto TSX)', icon: 'SHP', color: '#95bf47', category: 'TSX', sector: 'Australia & Canada' },
      { symbol: 'RY.TO', display: 'RY.TO', name: 'Royal Bank of Canada (TSX)', icon: 'RY', color: '#0051a5', category: 'TSX', sector: 'Australia & Canada' }
    ];

    // ETFs & Index Funds (43 ETFs: US Index, Sector, Global, Commodity, Bond & India BEES)
    const ETFS_LIST = [
      { symbol: 'SPY', display: 'SPY', name: 'SPDR S&P 500 ETF Trust', icon: 'SPY', color: '#dc2626', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'QQQ', display: 'QQQ', name: 'Invesco QQQ Trust (Nasdaq 100)', icon: 'QQQ', color: '#0284c7', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'IWM', display: 'IWM', name: 'iShares Russell 2000 ETF', icon: 'IWM', color: '#0d9488', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'DIA', display: 'DIA', name: 'SPDR Dow Jones Industrial ETF', icon: 'DIA', color: '#1d4ed8', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'VOO', display: 'VOO', name: 'Vanguard S&P 500 ETF', icon: 'VOO', color: '#991b1b', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'VTI', display: 'VTI', name: 'Vanguard Total Stock Market ETF', icon: 'VTI', color: '#7f1d1d', category: 'US Index ETF', sector: 'Index ETFs' },
      { symbol: 'XLK', display: 'XLK', name: 'Technology Select Sector SPDR', icon: 'XLK', color: '#2563eb', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'XLF', display: 'XLF', name: 'Financial Select Sector SPDR', icon: 'XLF', color: '#0284c7', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'XLE', display: 'XLE', name: 'Energy Select Sector SPDR', icon: 'XLE', color: '#ea580c', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'XLV', display: 'XLV', name: 'Health Care Select Sector SPDR', icon: 'XLV', color: '#16a34a', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'XLY', display: 'XLY', name: 'Consumer Discret. Select SPDR', icon: 'XLY', color: '#9333ea', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'XLI', display: 'XLI', name: 'Industrial Select Sector SPDR', icon: 'XLI', color: '#475569', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'SMH', display: 'SMH', name: 'VanEck Semiconductor ETF', icon: 'SMH', color: '#4f46e5', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'SOXX', display: 'SOXX', name: 'iShares Semiconductor ETF', icon: 'SOX', color: '#6366f1', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'ARKK', display: 'ARKK', name: 'ARK Innovation ETF', icon: 'ARK', color: '#0ea5e9', category: 'Sector ETF', sector: 'Sector & Leverage' },
      { symbol: 'TQQQ', display: 'TQQQ', name: 'ProShares UltraPro QQQ 3x', icon: 'TQQ', color: '#089981', category: '3x ETF', sector: 'Sector & Leverage' },
      { symbol: 'SQQQ', display: 'SQQQ', name: 'ProShares UltraPro Short QQQ', icon: 'SQQ', color: '#f23645', category: '3x Short', sector: 'Sector & Leverage' },
      { symbol: 'UVXY', display: 'UVXY', name: 'ProShares Ultra VIX Short-Term', icon: 'UVX', color: '#e11d48', category: 'Vol ETF', sector: 'Sector & Leverage' },
      { symbol: 'EEM', display: 'EEM', name: 'iShares MSCI Emerging Markets', icon: 'EEM', color: '#0d9488', category: 'Global ETF', sector: 'Global & REIT ETFs' },
      { symbol: 'EWJ', display: 'EWJ', name: 'iShares MSCI Japan ETF', icon: 'EWJ', color: '#1e40af', category: 'Global ETF', sector: 'Global & REIT ETFs' },
      { symbol: 'EWZ', display: 'EWZ', name: 'iShares MSCI Brazil ETF', icon: 'EWZ', color: '#15803d', category: 'Global ETF', sector: 'Global & REIT ETFs' },
      { symbol: 'FXI', display: 'FXI', name: 'iShares China Large-Cap ETF', icon: 'FXI', color: '#b91c1c', category: 'Global ETF', sector: 'Global & REIT ETFs' },
      { symbol: 'VNQ', display: 'VNQ', name: 'Vanguard Real Estate ETF', icon: 'VNQ', color: '#7c3aed', category: 'REIT ETF', sector: 'Global & REIT ETFs' },
      { symbol: 'GLD', display: 'GLD', name: 'SPDR Gold Shares ETF', icon: 'GLD', color: '#eab308', category: 'Commodity ETF', sector: 'Commodity ETFs' },
      { symbol: 'SLV', display: 'SLV', name: 'iShares Silver Trust ETF', icon: 'SLV', color: '#64748b', category: 'Commodity ETF', sector: 'Commodity ETFs' },
      { symbol: 'USO', display: 'USO', name: 'United States Oil Fund LP', icon: 'USO', color: '#334155', category: 'Commodity ETF', sector: 'Commodity ETFs' },
      { symbol: 'GDX', display: 'GDX', name: 'VanEck Gold Miners ETF', icon: 'GDX', color: '#ca8a04', category: 'Commodity ETF', sector: 'Commodity ETFs' },
      { symbol: 'TLT', display: 'TLT', name: 'iShares 20+ Year Treasury Bond', icon: 'TLT', color: '#1d4ed8', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'IEF', display: 'IEF', name: 'iShares 7-10 Year Treasury Bond', icon: 'IEF', color: '#0369a1', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'SHY', display: 'SHY', name: 'iShares 1-3 Year Treasury Bond', icon: 'SHY', color: '#0284c7', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'AGG', display: 'AGG', name: 'iShares Core US Aggregate Bond', icon: 'AGG', color: '#4f46e5', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'BND', display: 'BND', name: 'Vanguard Total Bond Market ETF', icon: 'BND', color: '#991b1b', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'LQD', display: 'LQD', name: 'iShares iBoxx Inv Grade Corp', icon: 'LQD', color: '#0f766e', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'HYG', display: 'HYG', name: 'iShares iBoxx High Yield Corp', icon: 'HYG', color: '#7c3aed', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'EMB', display: 'EMB', name: 'iShares JPMorgan USD EM Bond', icon: 'EMB', color: '#089981', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'TIP', display: 'TIP', name: 'iShares TIPS Bond ETF', icon: 'TIP', color: '#0284c7', category: 'Bond ETF', sector: 'Bond & Income ETFs' },
      { symbol: 'NIFTYBEES.NS', display: 'NIFTYBEES', name: 'Nippon India ETF Nifty 50 BeES', icon: 'NB', color: '#1e2a78', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'BANKBEES.NS', display: 'BANKBEES', name: 'Nippon India ETF Bank BeES', icon: 'BB', color: '#089981', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'JUNIORBEES.NS', display: 'JUNIORBEES', name: 'Nippon India ETF Nifty Next 50', icon: 'JB', color: '#2563eb', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'ITBEES.NS', display: 'ITBEES', name: 'Nippon India ETF Nifty IT', icon: 'ITB', color: '#6366f1', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'GOLDBEES.NS', display: 'GOLDBEES', name: 'Nippon India ETF Gold BeES', icon: 'GB', color: '#eab308', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'SILVERBEES.NS', display: 'SILVERBEES', name: 'Nippon India Silver ETF', icon: 'SB', color: '#64748b', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'CPSEETF.NS', display: 'CPSEETF', name: 'CPSE ETF (India PSU)', icon: 'CPS', color: '#0369a1', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'SMH', display: 'SMH', name: 'VanEck Semiconductor ETF', icon: 'SMH', color: '#76b900', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLK', display: 'XLK', name: 'Technology Select Sector SPDR', icon: 'XLK', color: '#0284c7', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLF', display: 'XLF', name: 'Financial Select Sector SPDR', icon: 'XLF', color: '#1e3a8a', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLE', display: 'XLE', name: 'Energy Select Sector SPDR', icon: 'XLE', color: '#dc2626', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLV', display: 'XLV', name: 'Health Care Select Sector SPDR', icon: 'XLV', color: '#0d9488', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLI', display: 'XLI', name: 'Industrial Select Sector SPDR', icon: 'XLI', color: '#d97706', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLC', display: 'XLC', name: 'Communication Services SPDR', icon: 'XLC', color: '#8b5cf6', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLP', display: 'XLP', name: 'Consumer Staples Select SPDR', icon: 'XLP', color: '#16a34a', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'XLY', display: 'XLY', name: 'Consumer Discretionary SPDR', icon: 'XLY', color: '#f59e0b', category: 'US ETF', sector: 'US Thematic & Sector' },
      { symbol: 'TQQQ', display: 'TQQQ', name: 'ProShares UltraPro QQQ (3x Bull)', icon: 'TQQ', color: '#089981', category: 'US ETF', sector: 'US Index & Leveraged' },
      { symbol: 'SQQQ', display: 'SQQQ', name: 'ProShares UltraPro Short QQQ (3x Bear)', icon: 'SQQ', color: '#f23645', category: 'US ETF', sector: 'US Index & Leveraged' },
      { symbol: 'NIFTYBEES.NS', display: 'NIFTYBEES', name: 'Nippon India ETF Nifty 50 BeES', icon: 'NB', color: '#1e2a78', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'BANKBEES.NS', display: 'BANKBEES', name: 'Nippon India ETF Bank BeES', icon: 'BB', color: '#089981', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'ITBEES.NS', display: 'ITBEES', name: 'Nippon India ETF Nifty IT', icon: 'IB', color: '#6366f1', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'JUNIORBEES.NS', display: 'JUNIORBEES', name: 'Nippon India ETF Nifty Next 50', icon: 'JB', color: '#2563eb', category: 'India ETF', sector: 'India BEES ETFs' },
      { symbol: 'MON100.NS', display: 'MON100', name: 'Motilal Oswal Nasdaq 100 ETF', icon: 'M100', color: '#0284c7', category: 'India ETF', sector: 'India BEES ETFs' },
    ];

    // World Indices, India Sector Indices & Volatility (39 Verified Live Indices)
    const GLOBAL_INDICES_LIST = [
      { symbol: '^NSEI', display: 'NIFTY 50', name: 'NSE NIFTY 50 Index', icon: '50', color: '#1e2a78', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^NSEBANK', display: 'BANK NIFTY', name: 'NSE Bank Nifty Index', icon: 'BNK', color: '#089981', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXFIN', display: 'FINNIFTY', name: 'Nifty Financial Services', icon: 'FIN', color: '#0284c7', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^BSESN', display: 'SENSEX', name: 'BSE SENSEX 30 Index', icon: 'BSE', color: '#2563eb', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^NSEMDCP50', display: 'MIDCAP 50', name: 'Nifty Midcap 50 Index', icon: 'MID', color: '#0d9488', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^INDIAVIX', display: 'INDIA VIX', name: 'India Volatility Index', icon: 'VIX', color: '#f97316', category: 'Volatility', sector: 'India & Sector Indices' },
      { symbol: '^CRSLDX', display: 'NIFTY 500', name: 'NSE Nifty 500 Index', icon: '500', color: '#1e40af', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNX100', display: 'NIFTY 100', name: 'NSE Nifty 100 Index', icon: '100', color: '#2563eb', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNX200', display: 'NIFTY 200', name: 'NSE Nifty 200 Index', icon: '200', color: '#0284c7', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXMETAL', display: 'NIFTY METAL', name: 'Nifty Metal Sector Index', icon: 'MTL', color: '#b45309', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXREALTY', display: 'NIFTY REALTY', name: 'Nifty Realty Sector Index', icon: 'RLT', color: '#475569', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXENERGY', display: 'NIFTY ENERGY', name: 'Nifty Energy Sector Index', icon: 'ENG', color: '#16a34a', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXPSUBANK', display: 'PSU BANK', name: 'Nifty PSU Bank Index', icon: 'PSU', color: '#be123c', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^GSPC', display: 'S&P 500', name: 'S&P 500 Index', icon: 'SPX', color: '#dc2626', category: 'US Index', sector: 'Americas & Volatility' },
      { symbol: '^IXIC', display: 'NASDAQ', name: 'Nasdaq Composite', icon: 'NDX', color: '#0284c7', category: 'US Index', sector: 'Americas & Volatility' },
      { symbol: '^DJI', display: 'DOW 30', name: 'Dow Jones Industrial Avg', icon: 'DJI', color: '#1d4ed8', category: 'US Index', sector: 'Americas & Volatility' },
      { symbol: '^RUT', display: 'RUSSELL 2000', name: 'Russell 2000 Small Cap', icon: 'RUT', color: '#0d9488', category: 'US Index', sector: 'Americas & Volatility' },
      { symbol: '^VIX', display: 'VIX', name: 'CBOE Volatility Index', icon: 'VIX', color: '#e11d48', category: 'Volatility', sector: 'Americas & Volatility' },
      { symbol: 'DX-Y.NYB', display: 'DXY', name: 'US Dollar Index', icon: 'DXY', color: '#089981', category: 'Currency Index', sector: 'Americas & Volatility' },
      { symbol: '^GSPTSE', display: 'TSX COMP', name: 'S&P/TSX Composite (Canada)', icon: 'TSX', color: '#dc2626', category: 'Americas', sector: 'Americas & Volatility' },
      { symbol: '^BVSP', display: 'IBOVESPA', name: 'B3 Ibovespa Index (Brazil)', icon: 'IBV', color: '#15803d', category: 'Americas', sector: 'Americas & Volatility' },
      { symbol: '^MXX', display: 'IPC MEXICO', name: 'S&P/BMV IPC Index (Mexico)', icon: 'MXX', color: '#16a34a', category: 'Americas', sector: 'Americas & Volatility' },
      { symbol: '^FTSE', display: 'FTSE 100', name: 'UK FTSE 100 Index', icon: 'UKX', color: '#0369a1', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^GDAXI', display: 'DAX 40', name: 'Germany DAX Performance Index', icon: 'DAX', color: '#eab308', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^FCHI', display: 'CAC 40', name: 'France CAC 40 Index', icon: 'CAC', color: '#2563eb', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^STOXX50E', display: 'EUROSTOXX 50', name: 'EURO STOXX 50 Index', icon: 'SX5', color: '#1d4ed8', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^IBEX', display: 'IBEX 35', name: 'Spain IBEX 35 Index', icon: 'IBX', color: '#dc2626', category: 'Europe Index', sector: 'Europe' },
      { symbol: 'FTSEMIB.MI', display: 'FTSE MIB', name: 'Italy FTSE MIB Index', icon: 'MIB', color: '#16a34a', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^AEX', display: 'AEX', name: 'Netherlands AEX Index', icon: 'AEX', color: '#ea580c', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^SSMI', display: 'SMI', name: 'Switzerland SMI 20 Index', icon: 'SMI', color: '#b91c1c', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^N225', display: 'NIKKEI 225', name: 'Japan Nikkei 225 Index', icon: '225', color: '#1e40af', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^HSI', display: 'HANG SENG', name: 'Hong Kong Hang Seng Index', icon: 'HSI', color: '#dc2626', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^KS11', display: 'KOSPI', name: 'South Korea KOSPI Index', icon: 'KOS', color: '#4f46e5', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^AXJO', display: 'ASX 200', name: 'Australia S&P/ASX 200 Index', icon: 'ASX', color: '#00843d', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '000001.SS', display: 'SSE COMP', name: 'Shanghai Composite Index', icon: 'SSE', color: '#b91c1c', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^TWII', display: 'TAIEX', name: 'Taiwan Weighted Index', icon: 'TWI', color: '#dc2626', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^STI', display: 'STI', name: 'Singapore Straits Times Index', icon: 'STI', color: '#0284c7', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^JKSE', display: 'IDX COMP', name: 'Jakarta Composite Index', icon: 'JKS', color: '#991b1b', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^NZ50', display: 'NZX 50', name: 'New Zealand NZX 50 Index', icon: 'NZ5', color: '#1e293b', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^CNXIT', display: 'NIFTY IT', name: 'Nifty IT Sector Index', icon: 'NIT', color: '#6366f1', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXAUTO', display: 'NIFTY AUTO', name: 'Nifty Auto Sector Index', icon: 'AUT', color: '#ea580c', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXPHARMA', display: 'NIFTY PHARMA', name: 'Nifty Pharma Sector Index', icon: 'PHM', color: '#16a34a', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXFMCG', display: 'NIFTY FMCG', name: 'Nifty FMCG Sector Index', icon: 'FMC', color: '#9333ea', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXINFRA', display: 'NIFTY INFRA', name: 'Nifty Infrastructure Index', icon: 'INF', color: '#0284c7', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^NSMIDCP', display: 'NIFTY NEXT 50', name: 'Nifty Next 50 Index', icon: 'NN50', color: '#2563eb', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: 'BSE-BANK.BO', display: 'BANKEX', name: 'BSE BANKEX Index', icon: 'BKX', color: '#0052b4', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^MDAXI', display: 'MDAX 50', name: 'Germany Mid-Cap MDAX Index', icon: 'MDA', color: '#eab308', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^TECDAX', display: 'TECDAX', name: 'Germany TecDAX Tech Index', icon: 'TEC', color: '#0284c7', category: 'Europe Index', sector: 'Europe' },
      { symbol: '^TA125.TA', display: 'TA-125', name: 'Tel Aviv 125 Index (Israel)', icon: 'TA', color: '#00247d', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^TASI.SR', display: 'TADAWUL', name: 'Tadawul All Share (Saudi Arabia)', icon: 'TAS', color: '#16a34a', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^SET.BK', display: 'SET', name: 'Thailand SET Index', icon: 'SET', color: '#0284c7', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^DFMGI', display: 'DFMGI', name: 'Dubai Financial Market General Index', icon: 'DFM', color: '#089981', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^ADI', display: 'ADX', name: 'Abu Dhabi Securities Exchange General Index', icon: 'ADX', color: '#15803d', category: 'Asia Index', sector: 'Asia-Pacific' },
      { symbol: '^MERV', display: 'MERVAL', name: 'Argentina S&P Merval Index', icon: 'MRV', color: '#2563eb', category: 'Americas Index', sector: 'Americas' },
      { symbol: '^MXX', display: 'IPC MEXICO', name: 'Mexico S&P/BMV IPC Index', icon: 'IPC', color: '#16a34a', category: 'Americas Index', sector: 'Americas' },
      { symbol: '^BVSP', display: 'IBOVESPA', name: 'Brazil Ibovespa Index', icon: 'IBOV', color: '#15803d', category: 'Americas Index', sector: 'Americas' },
      { symbol: '^GSPTSE', display: 'TSX', name: 'Canada S&P/TSX Composite Index', icon: 'TSX', color: '#dc2626', category: 'Americas Index', sector: 'Americas' },
      { symbol: '^CNXCONSUM', display: 'NIFTY CONSUMPTION', name: 'Nifty India Consumption Index', icon: 'CSM', color: '#f59e0b', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXMEDIA', display: 'NIFTY MEDIA', name: 'Nifty Media Index', icon: 'MED', color: '#ec4899', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXMETAL', display: 'NIFTY METAL', name: 'Nifty Metal Index', icon: 'MTL', color: '#64748b', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXREALTY', display: 'NIFTY REALTY', name: 'Nifty Realty Index', icon: 'RLT', color: '#8b5cf6', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXENERGY', display: 'NIFTY ENERGY', name: 'Nifty Energy Index', icon: 'NRG', color: '#10b981', category: 'India Index', sector: 'India & Sector Indices' },
      { symbol: '^CNXCOMMOD', display: 'NIFTY COMMODITIES', name: 'Nifty Commodities Index', icon: 'CMD', color: '#d97706', category: 'India Index', sector: 'India & Sector Indices' },
    ];

    // Commodities (26 Physical Markets: Precious/Base Metals, Energy, Grains, Softs, Livestock)
    const COMMODITIES_LIST = [
      { symbol: 'XAUUSD', display: 'XAU/USD', name: 'Gold Spot / US Dollar', icon: 'Au', color: '#eab308', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'XAGUSD', display: 'XAG/USD', name: 'Silver Spot / US Dollar', icon: 'Ag', color: '#94a3b8', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'GC=F', display: 'GC1! (COMEX Gold)', name: 'Gold COMEX Futures', icon: 'Au', color: '#ca8a04', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'SI=F', display: 'SI1! (COMEX Silver)', name: 'Silver COMEX Futures', icon: 'Ag', color: '#64748b', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'PL=F', display: 'PLATINUM', name: 'NYMEX Platinum Futures', icon: 'Pt', color: '#64748b', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'PA=F', display: 'PALLADIUM', name: 'NYMEX Palladium Futures', icon: 'Pd', color: '#475569', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'HG=F', display: 'COPPER (HG1!)', name: 'High Grade Copper Futures', icon: 'Cu', color: '#b45309', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'ALI=F', display: 'ALUMINUM', name: 'COMEX Aluminum Futures', icon: 'Al', color: '#0369a1', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'CL=F', display: 'USOIL (CL1!)', name: 'WTI Crude Oil Futures', icon: 'CL', color: '#1e293b', category: 'Energy', sector: 'Energy' },
      { symbol: 'BZ=F', display: 'UKOIL (BRN)', name: 'Brent Crude Oil Futures', icon: 'BZ', color: '#334155', category: 'Energy', sector: 'Energy' },
      { symbol: 'NG=F', display: 'NATGAS (NG1!)', name: 'Henry Hub Natural Gas', icon: 'NG', color: '#0284c7', category: 'Energy', sector: 'Energy' },
      { symbol: 'RB=F', display: 'RBOB GAS', name: 'RBOB Gasoline Futures', icon: 'RB', color: '#ea580c', category: 'Energy', sector: 'Energy' },
      { symbol: 'HO=F', display: 'HEATING OIL', name: 'NY Harbor ULSD Heating Oil', icon: 'HO', color: '#b45309', category: 'Energy', sector: 'Energy' },
      { symbol: 'ZC=F', display: 'CORN (ZC1!)', name: 'CBOT Corn Futures', icon: 'CRN', color: '#ca8a04', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZW=F', display: 'WHEAT (ZW1!)', name: 'CBOT Wheat Futures', icon: 'WHT', color: '#d97706', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZS=F', display: 'SOYBEAN (ZS1!)', name: 'CBOT Soybean Futures', icon: 'SOY', color: '#65a30d', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZL=F', display: 'SOYOIL (ZL1!)', name: 'CBOT Soybean Oil Futures', icon: 'ZLO', color: '#84cc16', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZM=F', display: 'SOYMEAL (ZM1!)', name: 'CBOT Soybean Meal Futures', icon: 'ZME', color: '#4d7c0f', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZO=F', display: 'OATS (ZO1!)', name: 'CBOT Oats Futures', icon: 'OAT', color: '#a16207', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'ZR=F', display: 'RICE (ZR1!)', name: 'CBOT Rough Rice Futures', icon: 'RIC', color: '#b45309', category: 'Grains', sector: 'Grains & Oilseeds' },
      { symbol: 'KC=F', display: 'COFFEE (KC1!)', name: 'ICE Coffee C Futures', icon: 'COF', color: '#78350f', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'SB=F', display: 'SUGAR (SB1!)', name: 'ICE Sugar No. 11 Futures', icon: 'SGR', color: '#16a34a', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'CC=F', display: 'COCOA (CC1!)', name: 'ICE Cocoa Futures', icon: 'COC', color: '#9a3412', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'CT=F', display: 'COTTON (CT1!)', name: 'ICE Cotton No. 2 Futures', icon: 'CTN', color: '#0ea5e9', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'OJ=F', display: 'ORANGE JUICE', name: 'ICE FCOJ-A Futures', icon: 'OJ', color: '#f97316', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'LBR=F', display: 'LUMBER (LBR)', name: 'CME Random Length Lumber', icon: 'LBR', color: '#854d0e', category: 'Softs', sector: 'Softs & Livestock' },
      { symbol: 'LE=F', display: 'LIVE CATTLE', name: 'CME Live Cattle Futures', icon: 'CTL', color: '#b91c1c', category: 'Livestock', sector: 'Softs & Livestock' },
      { symbol: 'HE=F', display: 'LEAN HOGS', name: 'CME Lean Hogs Futures', icon: 'HOG', color: '#be123c', category: 'Livestock', sector: 'Softs & Livestock' },
      { symbol: 'ZNC=F', display: 'ZINC (ZNC)', name: 'LME Zinc Futures', icon: 'Zn', color: '#64748b', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'NKL=F', display: 'NICKEL (NKL)', name: 'LME Nickel Futures', icon: 'Ni', color: '#475569', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'GF=F', display: 'FEEDER CATTLE', name: 'CME Feeder Cattle Futures', icon: 'FCT', color: '#ca8a04', category: 'Livestock', sector: 'Softs & Livestock' },
      { symbol: 'B0=F', display: 'GAS OIL', name: 'ICE Gas Oil Futures', icon: 'GO', color: '#1e293b', category: 'Energy', sector: 'Energy' },
      { symbol: 'URA', display: 'URANIUM (URA)', name: 'Global X Uranium Benchmark ETF', icon: 'U', color: '#10b981', category: 'Energy', sector: 'Energy' },
      { symbol: 'LIT', display: 'LITHIUM (LIT)', name: 'Global X Lithium & Battery Tech', icon: 'Li', color: '#06b6d4', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'KRBN', display: 'CARBON (KRBN)', name: 'KraneShares Global Carbon Strategy', icon: 'CO2', color: '#059669', category: 'Energy', sector: 'Energy' },
      { symbol: 'REMX', display: 'RARE EARTH (REMX)', name: 'VanEck Rare Earth & Strategic Metals', icon: 'RE', color: '#7c3aed', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'GOLDBEES.NS', display: 'GOLDBEES (MCX Gold)', name: 'Nippon India ETF Gold BeES (INR)', icon: 'Au₹', color: '#eab308', category: 'Metals', sector: 'Precious & Base Metals' },
      { symbol: 'SILVERBEES.NS', display: 'SILVERBEES (MCX Silver)', name: 'Nippon India Silver BeES (INR)', icon: 'Ag₹', color: '#94a3b8', category: 'Metals', sector: 'Precious & Base Metals' },
    ];

    // Financial Futures (10 Pure Equity Index E-Mini, FX & CME Crypto Contracts)
    const FUTURES_LIST = [
      { symbol: 'ES=F', display: 'ES1! (S&P)', name: 'E-Mini S&P 500 Futures', icon: 'ES', color: '#dc2626', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'NQ=F', display: 'NQ1! (NDX)', name: 'E-Mini Nasdaq-100 Futures', icon: 'NQ', color: '#0284c7', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'YM=F', display: 'YM1! (DOW)', name: 'E-Mini Dow Jones Futures', icon: 'YM', color: '#1d4ed8', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'RTY=F', display: 'RTY1! (RUT)', name: 'E-Mini Russell 2000 Futures', icon: 'RTY', color: '#0d9488', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'NKD=F', display: 'NKD1! (N225)', name: 'Nikkei 225 USD Futures', icon: 'NKD', color: '#1e40af', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: '6E=F', display: '6E1! (EUR Fut)', name: 'CME Euro FX Futures', icon: '6E', color: '#0052b4', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: '6B=F', display: '6B1! (GBP Fut)', name: 'CME British Pound Futures', icon: '6B', color: '#c8102e', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: '6J=F', display: '6J1! (JPY Fut)', name: 'CME Japanese Yen Futures', icon: '6J', color: '#bc002d', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'BTC=F', display: 'BTC1! (CME)', name: 'CME Bitcoin Futures', icon: 'BTF', color: '#f7931a', category: 'Crypto Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'ETH=F', display: 'ETH1! (CME)', name: 'CME Ether Futures', icon: 'ETF', color: '#627eea', category: 'Crypto Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'FDAX=F', display: 'FDAX1! (DAX)', name: 'Eurex DAX Futures', icon: 'DAX', color: '#eab308', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'FESX=F', display: 'FESX1! (SX5E)', name: 'Euro Stoxx 50 Futures', icon: 'SX5', color: '#1d4ed8', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: '6A=F', display: '6A1! (AUD Fut)', name: 'CME Australian Dollar Futures', icon: '6A', color: '#00843d', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: '6C=F', display: '6C1! (CAD Fut)', name: 'CME Canadian Dollar Futures', icon: '6C', color: '#dc2626', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: '6S=F', display: '6S1! (CHF Fut)', name: 'CME Swiss Franc Futures', icon: '6S', color: '#d52b1e', category: 'FX Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'MES=F', display: 'MES1! (Micro S&P)', name: 'Micro E-Mini S&P 500 Futures', icon: 'MES', color: '#dc2626', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'MNQ=F', display: 'MNQ1! (Micro NDX)', name: 'Micro E-Mini Nasdaq-100 Futures', icon: 'MNQ', color: '#0284c7', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'MYM=F', display: 'MYM1! (Micro DOW)', name: 'Micro E-Mini Dow Jones Futures', icon: 'MYM', color: '#1d4ed8', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'M2K=F', display: 'M2K1! (Micro RUT)', name: 'Micro E-Mini Russell 2000 Futures', icon: 'M2K', color: '#0d9488', category: 'Index Futures', sector: 'Equity Index Futures' },
      { symbol: 'MGC=F', display: 'MGC1! (Micro Gold)', name: 'Micro Gold COMEX Futures', icon: 'MGC', color: '#eab308', category: 'Commodity Futures', sector: 'Precious & Base Metals' },
      { symbol: 'MCL=F', display: 'MCL1! (Micro Crude)', name: 'Micro WTI Crude Oil Futures', icon: 'MCL', color: '#1e293b', category: 'Commodity Futures', sector: 'Energy' },
      { symbol: 'MBT=F', display: 'MBT1! (Micro BTC)', name: 'Micro Bitcoin CME Futures', icon: 'MBT', color: '#f7931a', category: 'Crypto Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'MET=F', display: 'MET1! (Micro ETH)', name: 'Micro Ether CME Futures', icon: 'MET', color: '#627eea', category: 'Crypto Futures', sector: 'FX & Crypto Futures' },
      { symbol: 'VX=F', display: 'VX1! (VIX Fut)', name: 'CBOE VIX Volatility Futures', icon: 'VX', color: '#dc2626', category: 'Volatility Futures', sector: 'Equity Index Futures' },
    ];

    // Bonds & Treasury Yields (8 Pure Government Bond Futures & Yields — Bond ETFs live in ETFS_LIST)
    const BONDS_LIST = [
      { symbol: 'ZN=F', display: 'ZN1! (10Y Note)', name: 'US 10-Year T-Note Futures', icon: '10Y', color: '#0d9488', category: 'Bond Futures', sector: 'Treasury Futures' },
      { symbol: 'ZB=F', display: 'ZB1! (30Y Bond)', name: 'US 30-Year T-Bond Futures', icon: '30Y', color: '#0284c7', category: 'Bond Futures', sector: 'Treasury Futures' },
      { symbol: 'ZF=F', display: 'ZF1! (5Y Note)', name: 'US 5-Year T-Note Futures', icon: '5Y', color: '#2563eb', category: 'Bond Futures', sector: 'Treasury Futures' },
      { symbol: 'ZT=F', display: 'ZT1! (2Y Note)', name: 'US 2-Year T-Note Futures', icon: '2Y', color: '#4f46e5', category: 'Bond Futures', sector: 'Treasury Futures' },
      { symbol: '^TNX', display: 'US10Y', name: 'US 10-Year Treasury Yield', icon: '10%', color: '#089981', category: 'Yield', sector: 'Benchmark Yields' },
      { symbol: '^FVX', display: 'US05Y', name: 'US 5-Year Treasury Yield', icon: '5%', color: '#14b8a6', category: 'Yield', sector: 'Benchmark Yields' },
      { symbol: '^TYX', display: 'US30Y', name: 'US 30-Year Treasury Yield', icon: '30%', color: '#0369a1', category: 'Yield', sector: 'Benchmark Yields' },
      { symbol: '^IRX', display: 'US13W', name: 'US 13-Week T-Bill Yield', icon: '3M%', color: '#6366f1', category: 'Yield', sector: 'Benchmark Yields' },
      { symbol: 'FGBL=F', display: 'BUND1! (10Y Bund)', name: 'Euro-Bund 10Y German Futures', icon: 'BD', color: '#eab308', category: 'Bond Futures', sector: 'European Bonds' },
      { symbol: 'FLG=F', display: 'GILT1! (10Y Gilt)', name: 'Long Gilt 10Y UK Futures', icon: 'GT', color: '#c8102e', category: 'Bond Futures', sector: 'European Bonds' },
    ];

    // Dynamic Registries (Populated at Runtime via /api/binance/tickers & /api/yahoo/search)
    let dynamicBinanceList = [];
    const dynamicBinanceSet = new Set();
    const dynamicMarketMeta = {};
    const yahooSearchCache = new Map();

    const COMMODITY_FUTURES_RE = /^(GC|SI|PL|PA|HG|ALI|CL|BZ|NG|RB|HO|ZC|ZW|ZS|ZL|ZM|ZO|ZR|KC|SB|CC|CT|OJ|LBR|LE|HE|MGC|MCL|ZNC|NKL|GF|B0)=F$/;
    const WORLD_EXCHANGE_RE = /\.(AS|PA|DE|SW|CO|L|T|HK|TW|KS|AX|TO|MI|BR|MC|ST|HE|OL)$/;

    function inferDynamicGroupFromSymbol(sym, qType = '') {
      const u = String(sym || '').toUpperCase();
      const qt = String(qType || '').toUpperCase();
      if (u.endsWith('=X')) return 'forex';
      if (u === 'ZN=F' || u === 'ZB=F' || u === 'ZF=F' || u === 'ZT=F' || u === '^TNX' || u === '^FVX' || u === '^TYX' || u === '^IRX') return 'bonds';
      if (COMMODITY_FUTURES_RE.test(u)) return 'commodities';
      if (u.endsWith('=F')) return 'futures';
      if (qt === 'ETF' || u.includes('BEES.NS') || u === 'CPSEETF.NS') return 'etfs';
      if (u.startsWith('^NSE') || u.startsWith('^BSE') || u.startsWith('^CNX') || u === '^INDIAVIX' || u === '^CRSLDX') return 'indices';
      if (u.endsWith('.NS') || u.endsWith('.BO')) return 'india';
      if (qt === 'INDEX' || u.startsWith('^') || u === 'DX-Y.NYB' || u === '000001.SS' || u === 'FTSEMIB.MI') return 'indices';
      if (WORLD_EXCHANGE_RE.test(u)) return 'world';
      if (qt === 'CURRENCY') return 'forex';
      if (qt === 'FUTURE') return 'futures';
      if (qt === 'CRYPTOCURRENCY' || (u.endsWith('USDT') && !u.includes('.'))) return 'crypto';
      return 'us';
    }

    function registerDynamicMarketAsset(item) {
      if (!item || !item.symbol) return null;
      const key = String(item.symbol).trim().toUpperCase();
      const existing = (typeof getMarketMeta === 'function') ? getMarketMeta(key) : null;
      if (existing) return existing;
      const group = item.group || inferDynamicGroupFromSymbol(key, item.quoteType);
      const baseShort = key.replace(/\.(NS|BO|L|AS|PA|DE|SW|CO|T|HK|TW|KS|AX|TO|MI)$/i, '').replace(/=X$/i, '').replace(/=F$/i, '').replace(/^\^/, '');
      const colorMap = {
        us: '#2563eb',
        india: '#089981',
        world: '#0284c7',
        etfs: '#9333ea',
        forex: '#0ea5e9',
        indices: '#7c3aed',
        commodities: '#ca8a04',
        futures: '#ea580c',
        bonds: '#0d9488',
        crypto: '#f7931a'
      };
      const entry = {
        symbol: item.symbol,
        display: item.display || (key.endsWith('USDT') ? key.replace('USDT', '/USDT') : baseShort),
        name: item.name || item.display || item.symbol,
        icon: item.icon || baseShort.slice(0, 3),
        color: item.color || colorMap[group] || '#2962ff',
        category: item.category || (item.exchDisp || group.toUpperCase()),
        group
      };
      dynamicMarketMeta[key] = entry;
      return entry;
    }

    function mapYahooSearchQuote(q) {
      if (!q || !q.symbol) return null;
      const sym = String(q.symbol).trim();
      const u = sym.toUpperCase();
      const qt = String(q.quoteType || '').toUpperCase();
      const group = inferDynamicGroupFromSymbol(u, qt);
      const baseShort = u.replace(/\.(NS|BO|L|AS|PA|DE|SW|CO|T|HK|TW|KS|AX|TO|MI)$/i, '').replace(/=X$/i, '').replace(/=F$/i, '').replace(/^\^/, '');
      const exchLabel = q.exchDisp || q.exchange || (qt === 'ETF' ? 'ETF' : (u.endsWith('.NS') ? 'NSE' : (u.endsWith('.BO') ? 'BSE' : qt || 'GLOBAL')));
      const colorMap = {
        us: '#2563eb',
        india: '#089981',
        world: '#0284c7',
        etfs: '#9333ea',
        forex: '#0ea5e9',
        indices: '#7c3aed',
        commodities: '#ca8a04',
        futures: '#ea580c',
        bonds: '#0d9488',
        crypto: '#f7931a'
      };
      return {
        symbol: sym,
        display: u.endsWith('=X') && baseShort.length === 6 ? `${baseShort.slice(0, 3)}/${baseShort.slice(3)}` : (u.endsWith('=F') ? `${baseShort} (Fut)` : baseShort),
        name: q.longname || q.shortname || q.name || sym,
        icon: baseShort.slice(0, 3),
        color: colorMap[group] || '#2962ff',
        category: exchLabel,
        quoteType: qt,
        group
      };
    }

    function getMarketUnitInfo(sym) {
      const u = String(sym || '').toUpperCase();
      if (u === '^TNX' || u === '^FVX' || u === '^TYX' || u === '^IRX') return { prefix: '', unit: '%' };
      if (u.endsWith('.NS') || u.endsWith('.BO') || u.includes('INR')) return { prefix: '', unit: 'INR' };
      if (u.endsWith('.L')) return { prefix: '', unit: 'GBp' };
      if (u.endsWith('.AS') || u.endsWith('.PA') || u.endsWith('.DE') || u.endsWith('.MI') || u.endsWith('.MC')) return { prefix: '€', unit: 'EUR' };
      if (u.endsWith('.SW')) return { prefix: '', unit: 'CHF' };
      if (u.endsWith('.CO')) return { prefix: '', unit: 'DKK' };
      if (u.endsWith('.T') || u === '^N225') return { prefix: '¥', unit: 'JPY' };
      if (u.endsWith('.HK')) return { prefix: 'HK$', unit: 'HKD' };
      if (u.endsWith('.TW')) return { prefix: 'NT$', unit: 'TWD' };
      if (u.endsWith('.KS')) return { prefix: '₩', unit: 'KRW' };
      if (u.endsWith('.AX')) return { prefix: 'A$', unit: 'AUD' };
      if (u.endsWith('.TO')) return { prefix: 'C$', unit: 'CAD' };
      if (u.startsWith('^') || u === 'DX-Y.NYB' || u === '000001.SS' || u === 'FTSEMIB.MI') return { prefix: '', unit: 'POINT' };
      if (u.endsWith('=X')) return { prefix: '', unit: 'FX' };
      if ((typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(u)) || u.endsWith('=F')) return { prefix: '$', unit: 'USD' };
      if (typeof US_STOCKS_LIST !== 'undefined' && US_STOCKS_LIST.some(x => x.symbol.toUpperCase() === u)) return { prefix: '$', unit: 'USD' };
      if (typeof ETFS_LIST !== 'undefined' && ETFS_LIST.some(x => x.symbol.toUpperCase() === u && !x.symbol.endsWith('.NS'))) return { prefix: '$', unit: 'USD' };
      const meta = (typeof dynamicMarketMeta !== 'undefined') ? dynamicMarketMeta[u] : null;
      if (meta && (meta.group === 'us' || meta.group === 'etfs')) return { prefix: '$', unit: 'USD' };
      return { prefix: '', unit: '' };
    }

    function getMarketMeta(sym) {
      if (!sym) return null;
      const raw = String(sym).trim().toUpperCase();
      const noSlash = raw.replace(/\//g, '');
      const c = BINANCE_CRYPTO_LIST.find(x => x.symbol === raw || x.symbol === noSlash || (x.display && x.display.toUpperCase() === raw) || x.symbol.replace('USDT', '/USDT') === raw);
      if (c) return { ...c, display: c.display || c.symbol.replace('USDT', '/USDT'), group: 'crypto' };
      if (typeof ETFS_LIST !== 'undefined') {
        const e = ETFS_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (e) return { ...e, group: 'etfs' };
      }
      if (typeof BONDS_LIST !== 'undefined') {
        const b = BONDS_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (b) return { ...b, group: 'bonds' };
      }
      if (typeof COMMODITIES_LIST !== 'undefined') {
        const cm = COMMODITIES_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (cm) return { ...cm, group: 'commodities' };
      }
      if (typeof FUTURES_LIST !== 'undefined') {
        const fut = FUTURES_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (fut) return { ...fut, group: 'futures' };
      }
      if (typeof GLOBAL_INDICES_LIST !== 'undefined') {
        const gi = GLOBAL_INDICES_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (gi) return { ...gi, group: 'indices' };
      }
      if (typeof WORLD_STOCKS_LIST !== 'undefined') {
        const w = WORLD_STOCKS_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (w) return { ...w, group: 'world' };
      }
      if (typeof US_STOCKS_LIST !== 'undefined') {
        const u = US_STOCKS_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw);
        if (u) return { ...u, group: 'us' };
      }
      const f = FOREX_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw || x.display.replace('/', '').toUpperCase() === noSlash);
      if (f) {
        const fxGroup = (f.category === 'Commodity' && typeof COMMODITIES_LIST !== 'undefined') ? 'commodities' : 'forex';
        return { ...f, group: fxGroup };
      }
      const ind = INDIA_STOCKS_LIST.find(x => x.symbol.toUpperCase() === raw || x.display.toUpperCase() === raw || x.symbol.replace('.NS', '').toUpperCase() === raw);
      if (ind) {
        const indGroup = (ind.category === 'Global Index' || (ind.category === 'Index' && typeof GLOBAL_INDICES_LIST !== 'undefined')) ? 'indices' : 'india';
        return { ...ind, group: indGroup };
      }
      if (typeof dynamicBinanceList !== 'undefined' && Array.isArray(dynamicBinanceList)) {
        const dc = dynamicBinanceList.find(x => x.symbol === raw || x.symbol === noSlash || x.symbol.replace('USDT', '/USDT') === raw);
        if (dc) return { ...dc, display: dc.display || dc.symbol.replace('USDT', '/USDT'), group: 'crypto' };
      }
      if (typeof dynamicMarketMeta !== 'undefined' && dynamicMarketMeta[raw]) {
        return dynamicMarketMeta[raw];
      }
      if (typeof dynamicBinanceSet !== 'undefined' && dynamicBinanceSet.has(noSlash) && noSlash.endsWith('USDT')) {
        const base = noSlash.slice(0, -4);
        return { symbol: noSlash, display: `${base}/USDT`, name: `${base} / TetherUS`, icon: base.slice(0, 3), color: '#2962ff', category: 'Spot', group: 'crypto' };
      }
      return null;
    }

    // Built-in Crisp SVG Country Flags for Global Indices, Sovereign Bonds & Forex
    const COUNTRY_FLAGS_SVG = {
      india: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#FF9933"/><rect width="24" height="8" y="8" fill="#FFFFFF"/><rect width="24" height="8" y="16" fill="#138808"/><circle cx="12" cy="12" r="2.7" fill="none" stroke="#000080" stroke-width="1.2"/><circle cx="12" cy="12" r="0.8" fill="#000080"/></svg>',
      us: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#FFFFFF"/><rect width="24" height="2.2" y="0" fill="#B22234"/><rect width="24" height="2.2" y="4.4" fill="#B22234"/><rect width="24" height="2.2" y="8.8" fill="#B22234"/><rect width="24" height="2.2" y="13.2" fill="#B22234"/><rect width="24" height="2.2" y="17.6" fill="#B22234"/><rect width="24" height="2.2" y="21.8" fill="#B22234"/><rect width="12" height="12.5" fill="#3C3B6E"/><circle cx="3.2" cy="3.2" r="0.9" fill="#FFF"/><circle cx="6.2" cy="3.2" r="0.9" fill="#FFF"/><circle cx="9.2" cy="3.2" r="0.9" fill="#FFF"/><circle cx="4.7" cy="6.2" r="0.9" fill="#FFF"/><circle cx="7.7" cy="6.2" r="0.9" fill="#FFF"/><circle cx="3.2" cy="9.2" r="0.9" fill="#FFF"/><circle cx="6.2" cy="9.2" r="0.9" fill="#FFF"/><circle cx="9.2" cy="9.2" r="0.9" fill="#FFF"/></svg>',
      uk: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#012169"/><path d="M0 0L24 24M24 0L0 24" stroke="#FFF" stroke-width="4.2"/><path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" stroke-width="2"/><path d="M12 0V24M0 12H24" stroke="#FFF" stroke-width="6.5"/><path d="M12 0V24M0 12H24" stroke="#C8102E" stroke-width="3.8"/></svg>',
      germany: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#000000"/><rect width="24" height="8" y="8" fill="#DD0000"/><rect width="24" height="8" y="16" fill="#FFCE00"/></svg>',
      france: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="8" height="24" x="0" fill="#0055A4"/><rect width="8" height="24" x="8" fill="#FFFFFF"/><rect width="8" height="24" x="16" fill="#EF4135"/></svg>',
      italy: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="8" height="24" x="0" fill="#009246"/><rect width="8" height="24" x="8" fill="#FFFFFF"/><rect width="8" height="24" x="16" fill="#CE2B37"/></svg>',
      spain: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="6" y="0" fill="#AA151B"/><rect width="24" height="12" y="6" fill="#F1BF00"/><rect width="24" height="6" y="18" fill="#AA151B"/><rect x="5" y="9" width="3" height="6" rx="1" fill="#AA151B"/></svg>',
      japan: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#FFFFFF"/><circle cx="12" cy="12" r="6" fill="#BC002D"/></svg>',
      hongkong: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#DE2910"/><polygon points="12,5.5 13.7,10.2 18.6,10.3 14.7,13.2 16.1,18 12,15.1 7.9,18 9.3,13.2 5.4,10.3 10.3,10.2" fill="#FFDE00"/></svg>',
      switzerland: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#D52B1E"/><rect x="10" y="5" width="4" height="14" fill="#FFFFFF"/><rect x="5" y="10" width="14" height="4" fill="#FFFFFF"/></svg>',
      netherlands: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#AE1C28"/><rect width="24" height="8" y="8" fill="#FFFFFF"/><rect width="24" height="8" y="16" fill="#21468B"/></svg>',
      korea: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#FFFFFF"/><circle cx="12" cy="12" r="5.5" fill="#C60C30"/><path d="M12 12a5.5 5.5 0 0 1-5.5 0A5.5 5.5 0 0 0 17.5 12a2.75 2.75 0 0 1-5.5 0z" fill="#003478"/></svg>',
      taiwan: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#FE0000"/><rect width="12" height="12" fill="#000095"/><circle cx="6" cy="6" r="3" fill="#FFFFFF"/></svg>',
      australia: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#00008B"/><path d="M0 0L12 12M12 0L0 12" stroke="#FFF" stroke-width="2"/><path d="M6 0V12M0 6H12" stroke="#FFF" stroke-width="3"/><path d="M6 0V12M0 6H12" stroke="#FF0000" stroke-width="1.6"/><circle cx="18" cy="7" r="1.4" fill="#FFF"/><circle cx="16" cy="15" r="1.2" fill="#FFF"/><circle cx="20" cy="17" r="1.1" fill="#FFF"/><circle cx="6" cy="18" r="1.7" fill="#FFF"/></svg>',
      newzealand: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#00247D"/><path d="M0 0L12 12M12 0L0 12" stroke="#FFF" stroke-width="1.8"/><path d="M6 0V12M0 6H12" stroke="#FFF" stroke-width="2.8"/><path d="M6 0V12M0 6H12" stroke="#CC142B" stroke-width="1.5"/><circle cx="18" cy="6.5" r="1.3" fill="#CC142B" stroke="#FFF" stroke-width="0.5"/><circle cx="16" cy="13" r="1.2" fill="#CC142B" stroke="#FFF" stroke-width="0.5"/><circle cx="20" cy="13" r="1.2" fill="#CC142B" stroke="#FFF" stroke-width="0.5"/><circle cx="18" cy="18.5" r="1.4" fill="#CC142B" stroke="#FFF" stroke-width="0.5"/></svg>',
      canada: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="6" height="24" x="0" fill="#FF0000"/><rect width="12" height="24" x="6" fill="#FFFFFF"/><rect width="6" height="24" x="18" fill="#FF0000"/><polygon points="12,6.5 13.4,10 16.5,9.5 14.3,12 15.2,15 12.6,14 12.6,17.5 11.4,17.5 11.4,14 8.8,15 9.7,12 7.5,9.5 10.6,10" fill="#FF0000"/></svg>',
      denmark: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#C60C30"/><rect x="7.5" y="0" width="3.5" height="24" fill="#FFFFFF"/><rect x="0" y="10.2" width="24" height="3.5" fill="#FFFFFF"/></svg>',
      sweden: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#006AA7"/><rect x="7.5" y="0" width="3.8" height="24" fill="#FECC02"/><rect x="0" y="10.1" width="24" height="3.8" fill="#FECC02"/></svg>',
      norway: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#BA0C2F"/><rect x="7" y="0" width="5" height="24" fill="#FFFFFF"/><rect x="0" y="9.5" width="24" height="5" fill="#FFFFFF"/><rect x="8.2" y="0" width="2.6" height="24" fill="#00205B"/><rect x="0" y="10.7" width="24" height="2.6" fill="#00205B"/></svg>',
      europe: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#003399"/><circle cx="12" cy="4" r="0.9" fill="#FFCC00"/><circle cx="16" cy="5.1" r="0.9" fill="#FFCC00"/><circle cx="18.9" cy="8" r="0.9" fill="#FFCC00"/><circle cx="20" cy="12" r="0.9" fill="#FFCC00"/><circle cx="18.9" cy="16" r="0.9" fill="#FFCC00"/><circle cx="16" cy="18.9" r="0.9" fill="#FFCC00"/><circle cx="12" cy="20" r="0.9" fill="#FFCC00"/><circle cx="8" cy="18.9" r="0.9" fill="#FFCC00"/><circle cx="5.1" cy="16" r="0.9" fill="#FFCC00"/><circle cx="4" cy="12" r="0.9" fill="#FFCC00"/><circle cx="5.1" cy="8" r="0.9" fill="#FFCC00"/><circle cx="8" cy="5.1" r="0.9" fill="#FFCC00"/></svg>',
      china: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#DE2910"/><polygon points="4.5,2.5 5.2,4.6 7.4,4.6 5.6,5.9 6.3,8 4.5,6.7 2.7,8 3.4,5.9 1.6,4.6 3.8,4.6" fill="#FFDE00"/><polygon points="9,1.5 9.4,2.5 10.5,2.5 9.6,3.1 10,4.1 9,3.5 8.1,4.1 8.4,3.1 7.6,2.5 8.6,2.5" fill="#FFDE00"/><polygon points="11,3.5 11.4,4.5 12.5,4.5 11.6,5.1 12,6.1 11,5.5 10.1,6.1 10.4,5.1 9.6,4.5 10.6,4.5" fill="#FFDE00"/><polygon points="11,7 11.4,8 12.5,8 11.6,8.6 12,9.6 11,9 10.1,9.6 10.4,8.6 9.6,8 10.6,8" fill="#FFDE00"/><polygon points="9,9.5 9.4,10.5 10.5,10.5 9.6,11.1 10,12.1 9,11.5 8.1,12.1 8.4,11.1 7.6,10.5 8.6,10.5" fill="#FFDE00"/></svg>',
      singapore: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="12" y="0" fill="#EF3340"/><rect width="24" height="12" y="12" fill="#FFFFFF"/><circle cx="7" cy="6" r="3.4" fill="#FFFFFF"/><circle cx="8.2" cy="6" r="3.1" fill="#EF3340"/><circle cx="10.5" cy="4.3" r="0.7" fill="#FFF"/><circle cx="12" cy="5.7" r="0.7" fill="#FFF"/><circle cx="11.2" cy="7.6" r="0.7" fill="#FFF"/><circle cx="9.2" cy="7.6" r="0.7" fill="#FFF"/><circle cx="8.7" cy="5.7" r="0.7" fill="#FFF"/></svg>',
      indonesia: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="12" y="0" fill="#CE1126"/><rect width="24" height="12" y="12" fill="#FFFFFF"/></svg>',
      poland: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="12" y="0" fill="#FFFFFF"/><rect width="24" height="12" y="12" fill="#DC143C"/></svg>',
      brazil: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#009B3A"/><polygon points="12,4 21,12 12,20 3,12" fill="#FEDF00"/><circle cx="12" cy="12" r="4.2" fill="#002776"/></svg>',
      mexico: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="8" height="24" x="0" fill="#006847"/><rect width="8" height="24" x="8" fill="#FFFFFF"/><rect width="8" height="24" x="16" fill="#CE1126"/><circle cx="12" cy="12" r="2.2" fill="#8B5A2B"/></svg>',
      israel: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#FFFFFF"/><rect width="24" height="3" y="2.5" fill="#0038B8"/><rect width="24" height="3" y="18.5" fill="#0038B8"/><polygon points="12,7.5 15.8,14 8.2,14" fill="none" stroke="#0038B8" stroke-width="1.2"/><polygon points="12,16.5 15.8,10 8.2,10" fill="none" stroke="#0038B8" stroke-width="1.2"/></svg>',
      saudi: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#006C35"/><rect x="5" y="14" width="14" height="1.6" rx="0.8" fill="#FFFFFF"/><rect x="6" y="8.5" width="12" height="2.4" rx="0.8" fill="#FFFFFF"/></svg>',
      thailand: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="4" y="0" fill="#A51931"/><rect width="24" height="4" y="4" fill="#FFFFFF"/><rect width="24" height="8" y="8" fill="#2D2A4A"/><rect width="24" height="4" y="16" fill="#FFFFFF"/><rect width="24" height="4" y="20" fill="#A51931"/></svg>',
      uae: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#00732F"/><rect width="24" height="8" y="8" fill="#FFFFFF"/><rect width="24" height="8" y="16" fill="#000000"/><rect width="6.5" height="24" x="0" fill="#FF0000"/></svg>',
      argentina: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#74ACDF"/><rect width="24" height="8" y="8" fill="#FFFFFF"/><rect width="24" height="8" y="16" fill="#74ACDF"/><circle cx="12" cy="12" r="2.6" fill="#F6B40E"/></svg>',
      southafrica: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="12" y="0" fill="#E03C31"/><rect width="24" height="12" y="12" fill="#001489"/><polygon points="0,4 10,12 0,20" fill="#000000"/><path d="M0 0L11 12L0 24M11 12H24" stroke="#007749" stroke-width="4.5" fill="none"/></svg>',
      turkey: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" fill="#E30A17"/><circle cx="10" cy="12" r="5" fill="#FFFFFF"/><circle cx="11.4" cy="12" r="4" fill="#E30A17"/><polygon points="15.5,12 17.5,12.7 16.3,11 16.3,13 17.5,11.3" fill="#FFFFFF"/></svg>',
      czech: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="12" y="0" fill="#FFFFFF"/><rect width="24" height="12" y="12" fill="#D7141A"/><polygon points="0,0 12,12 0,24" fill="#11457E"/></svg>',
      hungary: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="8" y="0" fill="#CE2939"/><rect width="24" height="8" y="8" fill="#FFFFFF"/><rect width="24" height="8" y="16" fill="#477050"/></svg>'
    };

    // Official Company Brand Domain Dictionary
    const MARKET_BRAND_DOMAIN_MAP = {
      // US Blue Chips & Tech Leaders
      'AAPL': 'apple.com', 'MSFT': 'microsoft.com', 'NVDA': 'nvidia.com', 'AMZN': 'amazon.com',
      'GOOGL': 'google.com', 'GOOG': 'google.com', 'META': 'meta.com', 'TSLA': 'tesla.com',
      'BRK-B': 'berkshirehathaway.com', 'BRK.B': 'berkshirehathaway.com', 'AVGO': 'broadcom.com',
      'TSM': 'tsmc.com', 'LLY': 'lilly.com', 'WMT': 'walmart.com', 'JPM': 'jpmorganchase.com',
      'V': 'visa.com', 'MA': 'mastercard.com', 'XOM': 'exxonmobil.com', 'UNH': 'unitedhealthgroup.com',
      'ORCL': 'oracle.com', 'COST': 'costco.com', 'HD': 'homedepot.com', 'PG': 'pg.com',
      'JNJ': 'jnj.com', 'BAC': 'bankofamerica.com', 'ABBV': 'abbvie.com', 'CRM': 'salesforce.com',
      'NFLX': 'netflix.com', 'KO': 'coca-colacompany.com', 'AMD': 'amd.com', 'PEP': 'pepsico.com',
      'CVX': 'chevron.com', 'MRK': 'merck.com', 'ADBE': 'adobe.com', 'TMO': 'thermofisher.com',
      'LIN': 'linde.com', 'MCD': 'mcdonalds.com', 'CSCO': 'cisco.com', 'ACN': 'accenture.com',
      'ABT': 'abbott.com', 'QCOM': 'qualcomm.com', 'GE': 'ge.com', 'CAT': 'caterpillar.com',
      'VZ': 'verizon.com', 'INTU': 'intuit.com', 'TXN': 'ti.com', 'IBM': 'ibm.com',
      'DIS': 'disney.com', 'AMAT': 'appliedmaterials.com', 'PFE': 'pfizer.com', 'NOW': 'servicenow.com',
      'PM': 'pmi.com', 'UBER': 'uber.com', 'INTC': 'intel.com', 'NKE': 'nike.com',
      'BA': 'boeing.com', 'PLTR': 'palantir.com', 'COIN': 'coinbase.com', 'SNOW': 'snowflake.com',
      'PYPL': 'paypal.com', 'SQ': 'block.xyz', 'CRWD': 'crowdstrike.com', 'ARM': 'arm.com',
      'MU': 'micron.com', 'PANW': 'paloaltonetworks.com', 'MSTR': 'microstrategy.com',
      'SHOP': 'shopify.com', 'SPOT': 'spotify.com', 'ABNB': 'airbnb.com', 'HOOD': 'robinhood.com',
      'BABA': 'alibaba.com', 'NVO': 'novonordisk.com', 'ASML': 'asml.com', 'SAP': 'sap.com', 'SONY': 'sony.com',

      // Indian NSE Equities
      'RELIANCE.NS': 'ril.com', 'RELIANCE': 'ril.com',
      'TCS.NS': 'tata.com', 'TCS': 'tata.com',
      'HDFCBANK.NS': 'hdfcbank.com', 'HDFCBANK': 'hdfcbank.com',
      'INFY.NS': 'infosys.com', 'INFY': 'infosys.com',
      'ICICIBANK.NS': 'icicibank.com', 'ICICIBANK': 'icicibank.com',
      'SBIN.NS': 'sbi.co.in', 'SBIN': 'sbi.co.in',
      'WIPRO.NS': 'wipro.com', 'WIPRO': 'wipro.com',
      'MARUTI.NS': 'marutisuzuki.com', 'MARUTI': 'marutisuzuki.com',
      'BHARTIARTL.NS': 'airtel.in', 'BHARTIARTL': 'airtel.in', 'AIRTEL': 'airtel.in',
      'ITC.NS': 'itcportal.com', 'ITC': 'itcportal.com',
      'LT.NS': 'larsentoubro.com', 'LT': 'larsentoubro.com',
      'AXISBANK.NS': 'axisbank.com', 'AXISBANK': 'axisbank.com',
      'KOTAKBANK.NS': 'kotak.com', 'KOTAKBANK': 'kotak.com',
      'TATASTEEL.NS': 'tatasteel.com', 'TATASTEEL': 'tatasteel.com',
      'NTPC.NS': 'ntpc.co.in', 'NTPC': 'ntpc.co.in',
      'TATAMOTORS.NS': 'tatamotors.com', 'TATAMOTORS': 'tatamotors.com',
      'SUNPHARMA.NS': 'sunpharma.com', 'SUNPHARMA': 'sunpharma.com',
      'ONGC.NS': 'ongcindia.com', 'ONGC': 'ongcindia.com',
      'TITAN.NS': 'titancompany.in', 'TITAN': 'titancompany.in',
      'ADANIENT.NS': 'adanienterprises.com', 'ADANIENT': 'adanienterprises.com',
      'ADANIPORTS.NS': 'adaniports.com', 'ADANIPORTS': 'adaniports.com',
      'COALINDIA.NS': 'coalindia.in', 'COALINDIA': 'coalindia.in',
      'BAJFINANCE.NS': 'bajajfinserv.in', 'BAJFINANCE': 'bajajfinserv.in',
      'BAJAJFINSV.NS': 'bajajfinserv.in', 'BAJAJFINSV': 'bajajfinserv.in',
      'HINDUNILVR.NS': 'hul.co.in', 'HINDUNILVR': 'hul.co.in',
      'ASIANPAINT.NS': 'asianpaints.com', 'ASIANPAINT': 'asianpaints.com',
      'HCLTECH.NS': 'hcltech.com', 'HCLTECH': 'hcltech.com',
      'POWERGRID.NS': 'powergrid.in', 'POWERGRID': 'powergrid.in',
      'ULTRACEMCO.NS': 'ultratechcement.com', 'ULTRACEMCO': 'ultratechcement.com',
      'NESTLEIND.NS': 'nestle.in', 'NESTLEIND': 'nestle.in',
      'JSWSTEEL.NS': 'jsw.in', 'JSWSTEEL': 'jsw.in',
      'GRASIM.NS': 'grasim.com', 'GRASIM': 'grasim.com',
      'TECHM.NS': 'techmahindra.com', 'TECHM': 'techmahindra.com',
      'M&M.NS': 'mahindra.com', 'M&M': 'mahindra.com',
      'BRITANNIA.NS': 'britannia.co.in', 'BRITANNIA': 'britannia.co.in',
      'CIPLA.NS': 'cipla.com', 'CIPLA': 'cipla.com',
      'EICHERMOT.NS': 'eicher.in', 'EICHERMOT': 'eicher.in',
      'DIVISLAB.NS': 'divislabs.com', 'DIVISLAB': 'divislabs.com',
      'DRREDDY.NS': 'drreddys.com', 'DRREDDY': 'drreddys.com',
      'HEROMOTOCO.NS': 'heromotocorp.com', 'HEROMOTOCO': 'heromotocorp.com',
      'HINDALCO.NS': 'hindalco.com', 'HINDALCO': 'hindalco.com',
      'INDUSINDBK.NS': 'indusind.com', 'INDUSINDBK': 'indusind.com',
      'APOLLOHOSP.NS': 'apollohospitals.com', 'APOLLOHOSP': 'apollohospitals.com',
      'BPCL.NS': 'bharatpetroleum.in', 'BPCL': 'bharatpetroleum.in',
      'VEDL.NS': 'vedantalimited.com', 'VEDL': 'vedantalimited.com',
      'ZOMATO': 'zomato.com',
      'PAYTM.NS': 'paytm.com', 'PAYTM': 'paytm.com',
      'JIOFIN.NS': 'jiofinancialservices.com', 'JIOFIN': 'jiofinancialservices.com',
      'HAL.NS': 'hal-india.co.in', 'HAL': 'hal-india.co.in',
      'BEL.NS': 'bel-india.in', 'BEL': 'bel-india.in',
      'IRCTC.NS': 'irctc.co.in', 'IRCTC': 'irctc.co.in',
      'PFC.NS': 'pfcindia.com', 'PFC': 'pfcindia.com',
      'RECLTD.NS': 'recindia.nic.in', 'RECLTD': 'recindia.nic.in',
      'BHEL.NS': 'bhel.com', 'BHEL': 'bhel.com',
      'IOC.NS': 'iocl.com', 'IOC': 'iocl.com',
      'DLF.NS': 'dlf.in', 'DLF': 'dlf.in',
      'TRENT.NS': 'trentlimited.com', 'TRENT': 'trentlimited.com',
      'TVSMOTOR.NS': 'tvsmotor.com', 'TVSMOTOR': 'tvsmotor.com',
      'DMART.NS': 'dmartindia.com', 'DMART': 'dmartindia.com',
      'CHOLAFIN.NS': 'cholamandalam.com', 'CHOLAFIN': 'cholamandalam.com',
      'SIEMENS.NS': 'siemens.com', 'SIEMENS': 'siemens.com',
      'ABB.NS': 'abb.com', 'ABB': 'abb.com',
      'MOTHERSON.NS': 'motherson.com', 'MOTHERSON': 'motherson.com',
      'PIDILITIND.NS': 'pidilite.com', 'PIDILITIND': 'pidilite.com',
      'HAVELLS.NS': 'havells.com', 'HAVELLS': 'havells.com',
      'SHREECEM.NS': 'shreecement.com', 'SHREECEM': 'shreecement.com',
      'GAIL.NS': 'gailonline.com', 'GAIL': 'gailonline.com',
      'TATACONSUM.NS': 'tataconsumer.com', 'TATACONSUM': 'tataconsumer.com',
      'LTIM': 'ltimindtree.com',
      'SBICARD.NS': 'sbicard.com', 'SBICARD': 'sbicard.com',
      'POLYCAB.NS': 'polycab.com', 'POLYCAB': 'polycab.com',
      'NAUKRI.NS': 'infoedge.in', 'NAUKRI': 'infoedge.in',
      'PERSISTENT.NS': 'persistent.com', 'PERSISTENT': 'persistent.com',
      'KPITTECH.NS': 'kpit.com', 'KPITTECH': 'kpit.com',
      'COFORGE.NS': 'coforge.com', 'COFORGE': 'coforge.com',
      'TATAELXSI.NS': 'tataelxsi.com', 'TATAELXSI': 'tataelxsi.com',
      'MUTHOOTFIN.NS': 'muthootfinance.com', 'MUTHOOTFIN': 'muthootfinance.com',
      'GODREJCP.NS': 'godrejcp.com', 'GODREJCP': 'godrejcp.com',
      'DABUR.NS': 'dabur.com', 'DABUR': 'dabur.com',
      'MARICO.NS': 'marico.com', 'MARICO': 'marico.com',
      'COLPAL.NS': 'colgatepalmolive.co.in', 'COLPAL': 'colgatepalmolive.co.in',
      'BERGEPAINT.NS': 'bergerpaints.com', 'BERGEPAINT': 'bergerpaints.com',
      'AMBUJACEM.NS': 'ambujacement.com', 'AMBUJACEM': 'ambujacement.com',
      'ACC.NS': 'acclimited.com', 'ACC': 'acclimited.com',
      'SAIL.NS': 'sail.co.in', 'SAIL': 'sail.co.in',
      'JINDALSTEL.NS': 'jindalsteelpower.com', 'JINDALSTEL': 'jindalsteelpower.com',
      'NMDC.NS': 'nmdc.co.in', 'NMDC': 'nmdc.co.in',
      'NATIONALUM.NS': 'nalcoindia.com', 'NATIONALUM': 'nalcoindia.com',

      // Additional India NSE Equities
      'ADANIGREEN.NS': 'adanigreenenergy.com', 'ADANIGREEN': 'adanigreenenergy.com',
      'TATAPOWER.NS': 'tatapower.com', 'TATAPOWER': 'tatapower.com',
      'TMCV.NS': 'tatamotors.com', 'TMCV': 'tatamotors.com',
      'ETERNAL.NS': 'eternal.com', 'ETERNAL': 'eternal.com', 'ZOMATO.NS': 'zomato.com',
      'BAJAJ-AUTO.NS': 'bajajauto.com', 'BAJAJ-AUTO': 'bajajauto.com',
      'PNB.NS': 'pnbindia.in', 'PNB': 'pnbindia.in',
      'BANKBARODA.NS': 'bankofbaroda.in', 'BANKBARODA': 'bankofbaroda.in',
      'CANBK.NS': 'canarabank.com', 'CANBK': 'canarabank.com',
      'IRFC.NS': 'irfc.co.in', 'IRFC': 'irfc.co.in',
      'RVNL.NS': 'rvnl.org', 'RVNL': 'rvnl.org',
      'MAZDOCK.NS': 'mazagondock.in', 'MAZDOCK': 'mazagondock.in',
      'COCHINSHIP.NS': 'cochinshipyard.in', 'COCHINSHIP': 'cochinshipyard.in',
      'VBL.NS': 'varunbeverages.com', 'VBL': 'varunbeverages.com',
      'DIXON.NS': 'dixontechnologies.com', 'DIXON': 'dixontechnologies.com',
      'INDIGO.NS': 'goindigo.in', 'INDIGO': 'goindigo.in',
      'SUZLON.NS': 'suzlon.com', 'SUZLON': 'suzlon.com',
      'POLICYBZR.NS': 'policybazaar.com', 'POLICYBZR': 'policybazaar.com',
      'FEDERALBNK.NS': 'federalbank.co.in', 'FEDERALBNK': 'federalbank.co.in',
      'IDFCFIRSTB.NS': 'idfcfirstbank.com', 'IDFCFIRSTB': 'idfcfirstbank.com',
      'GODREJPROP.NS': 'godrejproperties.com', 'GODREJPROP': 'godrejproperties.com',
      'IREDA.NS': 'ireda.in', 'IREDA': 'ireda.in',
      'SHRIRAMFIN.NS': 'shriramfinance.in', 'SHRIRAMFIN': 'shriramfinance.in',
      'LTTS.NS': 'ltts.com', 'LTTS': 'ltts.com',
      'UNITDSPR.NS': 'diageoindia.com', 'UNITDSPR': 'diageoindia.com',
      'INDHOTEL.NS': 'ihcltata.com', 'INDHOTEL': 'ihcltata.com',
      'ASHOKLEY.NS': 'ashokleyland.com', 'ASHOKLEY': 'ashokleyland.com',
      'EXIDEIND.NS': 'exideindustries.com', 'EXIDEIND': 'exideindustries.com',
      'BALKRISIND.NS': 'bkt-tires.com', 'BALKRISIND': 'bkt-tires.com',
      'MRF.NS': 'mrftyres.com', 'MRF': 'mrftyres.com',
      'LICI.NS': 'licindia.in', 'LICI': 'licindia.in',
      'SBILIFE.NS': 'sbilife.co.in', 'SBILIFE': 'sbilife.co.in',
      'HDFCLIFE.NS': 'hdfclife.com', 'HDFCLIFE': 'hdfclife.com',
      'ICICIPRULI.NS': 'iciciprulife.com', 'ICICIPRULI': 'iciciprulife.com',
      'ICICIGI.NS': 'icicilombard.com', 'ICICIGI': 'icicilombard.com',
      'MCX.NS': 'mcxindia.com', 'MCX': 'mcxindia.com',
      'BSE.NS': 'bseindia.com', 'BSE': 'bseindia.com',
      'CDSL.NS': 'cdslindia.com', 'CDSL': 'cdslindia.com',
      'CAMS.NS': 'camsonline.com', 'CAMS': 'camsonline.com',
      'NHPC.NS': 'nhpcindia.com', 'NHPC': 'nhpcindia.com',
      'SJVN.NS': 'sjvn.nic.in', 'SJVN': 'sjvn.nic.in',
      'IOB.NS': 'iob.in', 'IOB': 'iob.in',
      'UCOBANK.NS': 'ucobank.com', 'UCOBANK': 'ucobank.com',
      'MAHABANK.NS': 'bankofmaharashtra.in', 'MAHABANK': 'bankofmaharashtra.in',
      'CENTRALBK.NS': 'centralbankofindia.co.in', 'CENTRALBK': 'centralbankofindia.co.in',
      'INDIANB.NS': 'indianbank.in', 'INDIANB': 'indianbank.in',
      'UNIONBANK.NS': 'unionbankofindia.co.in', 'UNIONBANK': 'unionbankofindia.co.in',
      'HINDZINC.NS': 'hzlindia.com', 'HINDZINC': 'hzlindia.com',
      'LUPIN.NS': 'lupin.com', 'LUPIN': 'lupin.com',
      'AUROPHARMA.NS': 'aurobindo.com', 'AUROPHARMA': 'aurobindo.com',
      'BIOCON.NS': 'biocon.com', 'BIOCON': 'biocon.com',
      'ALKEM.NS': 'alkemlabs.com', 'ALKEM': 'alkemlabs.com',
      'TORNTPHARM.NS': 'torrentpharma.com', 'TORNTPHARM': 'torrentpharma.com',
      'MANAPPURAM.NS': 'manappuram.com', 'MANAPPURAM': 'manappuram.com',
      'POONAWALLA.NS': 'poonawallafincorp.com', 'POONAWALLA': 'poonawallafincorp.com',
      'ABCAPITAL.NS': 'adityabirlacapital.com', 'ABCAPITAL': 'adityabirlacapital.com',
      'MFSL.NS': 'maxfinancialservices.com', 'MFSL': 'maxfinancialservices.com',
      'GRSE.NS': 'grse.in', 'GRSE': 'grse.in',
      'BOSCHLTD.NS': 'bosch.in', 'BOSCHLTD': 'bosch.in',
      'CUMMINSIND.NS': 'cummins.com', 'CUMMINSIND': 'cummins.com',
      'TATACOMM.NS': 'tatacommunications.com', 'TATACOMM': 'tatacommunications.com',
      'VOLTAS.NS': 'voltas.com', 'VOLTAS': 'voltas.com',
      'BLUEDART.NS': 'bluedart.com', 'BLUEDART': 'bluedart.com',
      'DELHIVERY.NS': 'delhivery.com', 'DELHIVERY': 'delhivery.com',
      'NYKAA.NS': 'nykaa.com', 'NYKAA': 'nykaa.com',

      // Additional US Equities
      'COP': 'conocophillips.com', 'SBUX': 'starbucks.com', 'LMT': 'lockheedmartin.com', 'RTX': 'rtx.com',
      'DE': 'deere.com', 'GS': 'goldmansachs.com', 'MS': 'morganstanley.com', 'WFC': 'wellsfargo.com',
      'BLK': 'blackrock.com', 'LRCX': 'lamresearch.com', 'KLAC': 'kla.com', 'SMCI': 'supermicro.com',
      'MRVL': 'marvell.com', 'XYZ': 'block.xyz', 'RIVN': 'rivian.com', 'MARA': 'mara.com',
      'RIOT': 'riotplatforms.com', 'NET': 'cloudflare.com', 'ROKU': 'roku.com', 'RBLX': 'roblox.com',
      'SOFI': 'sofi.com', 'CLSK': 'cleanspark.com', 'DELL': 'dell.com', 'HPQ': 'hp.com',
      'WDAY': 'workday.com', 'TEAM': 'atlassian.com', 'DDOG': 'datadoghq.com', 'ZS': 'zscaler.com',
      'MDB': 'mongodb.com', 'TTD': 'thetradedesk.com', 'APP': 'applovin.com', 'AFRM': 'affirm.com',
      'UPST': 'upstart.com', 'DKNG': 'draftkings.com', 'PENN': 'pennentertainment.com', 'NCLH': 'ncl.com',
      'RCL': 'royalcaribbean.com', 'CCL': 'carnival.com', 'UAL': 'united.com', 'DAL': 'delta.com',
      'AAL': 'aa.com', 'LUV': 'southwest.com', 'FDX': 'fedex.com', 'UPS': 'ups.com',
      'HON': 'honeywell.com', 'NOC': 'northropgrumman.com', 'GD': 'gd.com', 'VLO': 'valero.com',
      'MPC': 'marathonpetroleum.com', 'PSX': 'phillips66.com', 'OXY': 'oxy.com', 'SLB': 'slb.com',
      'BKR': 'bakerhughes.com', 'KMI': 'kindermorgan.com',

      // Global Blue-Chips & ETFs
      'NESN.SW': 'nestle.com', 'MC.PA': 'lvmh.com', 'RMS.PA': 'hermes.com', 'OR.PA': 'loreal.com',
      'TTE.PA': 'totalenergies.com', 'ASML.AS': 'asml.com', 'SAP.DE': 'sap.com', 'SAP.PA': 'sap.com',
      'ROG': 'roche.com', 'NOVN.SW': 'novartis.com', 'AIR.PA': 'airbus.com', 'BMW.DE': 'bmw.com',
      'MBG.DE': 'mercedes-benz.com', 'VOW3.DE': 'volkswagen.com', 'SIE.DE': 'siemens.com', 'ALV.DE': 'allianz.com',
      'SAN.MC': 'santander.com', 'IBE.MC': 'iberdrola.com', 'ENEL.MI': 'enel.com', 'ENI.MI': 'eni.com',
      'RACE.MI': 'ferrari.com', 'RACE': 'ferrari.com', '7203.T': 'toyota-global.com', '6758.T': 'sony.com', '9984.T': 'softbank.jp',
      '6861.T': 'keyence.com', '7974.T': 'nintendo.co.jp', '6501.T': 'hitachi.com', '8306.T': 'mufg.jp',
      '005930.KS': 'samsung.com', '000660.KS': 'skhynix.com', '005380.KS': 'hyundai.com',
      '0700.HK': 'tencent.com', '9988.HK': 'alibaba.com', '3690.HK': 'meituan.com', '9888.HK': 'baidu.com',
      '1810.HK': 'mi.com', '1211.HK': 'byd.com', '2330.TW': 'tsmc.com',
      'SHEL.L': 'shell.com', 'AZN.L': 'astrazeneca.com', 'HSBA.L': 'hsbc.com', 'ULVR.L': 'unilever.com',
      'BP.L': 'bp.com', 'RIO.L': 'riotinto.com', 'BARC.L': 'barclays.co.uk', 'NOVO-B.CO': 'novonordisk.com',
      'BHP.AX': 'bhp.com', 'CBA.AX': 'commbank.com.au', 'SHOP.TO': 'shopify.com', 'RY.TO': 'rbc.com',
      'SPY': 'ssga.com', 'DIA': 'ssga.com', 'XLK': 'ssga.com', 'XLF': 'ssga.com', 'XLE': 'ssga.com',
      'XLV': 'ssga.com', 'XLY': 'ssga.com', 'XLI': 'ssga.com', 'XLC': 'ssga.com', 'XLP': 'ssga.com',
      'QQQ': 'invesco.com', 'VOO': 'vanguard.com', 'VTI': 'vanguard.com', 'VT': 'vanguard.com',
      'VGK': 'vanguard.com', 'VNQ': 'vanguard.com', 'BND': 'vanguard.com',
      'IVV': 'ishares.com', 'IWM': 'ishares.com', 'SOXX': 'ishares.com', 'IBB': 'ishares.com',
      'SLV': 'ishares.com', 'TLT': 'ishares.com', 'IEF': 'ishares.com', 'SHY': 'ishares.com',
      'AGG': 'ishares.com', 'LQD': 'ishares.com', 'HYG': 'ishares.com', 'EMB': 'ishares.com',
      'TIP': 'ishares.com', 'EEM': 'ishares.com', 'EWJ': 'ishares.com', 'EWZ': 'ishares.com',
      'FXI': 'ishares.com', 'INDA': 'ishares.com',
      'TQQQ': 'proshares.com', 'SQQQ': 'proshares.com', 'UVXY': 'proshares.com',
      'ARKK': 'ark-funds.com', 'SMH': 'vaneck.com', 'GDX': 'vaneck.com', 'REMX': 'vaneck.com',
      'URA': 'globalxetfs.com', 'LIT': 'globalxetfs.com', 'KRBN': 'kraneshares.com',
      'USO': 'uscfinvestments.com', 'UNG': 'uscfinvestments.com',
      'GLD': 'spdrgoldshares.com',
      'NIFTYBEES.NS': 'nipponindiaim.com', 'BANKBEES.NS': 'nipponindiaim.com', 'GOLDBEES.NS': 'nipponindiaim.com',
      'SILVERBEES.NS': 'nipponindiaim.com', 'JUNIORBEES.NS': 'nipponindiaim.com', 'ITBEES.NS': 'nipponindiaim.com',
      'CPSEETF.NS': 'nipponindiaim.com', 'MON100.NS': 'motilaloswalmf.com'
    };

    const CURRENCY_FLAG_MAP = {
      USD: 'us', EUR: 'europe', GBP: 'uk', JPY: 'japan', INR: 'india',
      AUD: 'australia', CAD: 'canada', CHF: 'switzerland', NZD: 'newzealand',
      SGD: 'singapore', HKD: 'hongkong', CNH: 'china', CNY: 'china',
      MXN: 'mexico', BRL: 'brazil', AED: 'uae', ZAR: 'southafrica',
      SAR: 'saudi', THB: 'thailand', IDR: 'indonesia', KRW: 'korea',
      TWD: 'taiwan', DKK: 'denmark', SEK: 'sweden', NOK: 'norway',
      TRY: 'turkey', PLN: 'poland', ILS: 'israel', ARS: 'argentina', CZK: 'czech', HUF: 'hungary'
    };

    const COMMODITY_VECTOR_SVGS = {
      gold: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" rx="12" fill="#181204"/><polygon points="7,8.5 17,8.5 19.5,16 4.5,16" fill="#FACC15"/><polygon points="7,8.5 17,8.5 15.6,11.2 8.4,11.2" fill="#FEF08A"/></svg>',
      silver: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" rx="12" fill="#101319"/><polygon points="7,8.5 17,8.5 19.5,16 4.5,16" fill="#CBD5E1"/><polygon points="7,8.5 17,8.5 15.6,11.2 8.4,11.2" fill="#F1F5F9"/></svg>',
      copper: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" rx="12" fill="#1a0d05"/><polygon points="7,8.5 17,8.5 19.5,16 4.5,16" fill="#D97706"/><polygon points="7,8.5 17,8.5 15.6,11.2 8.4,11.2" fill="#FDBA74"/></svg>',
      oil: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" rx="12" fill="#0d111a"/><path d="M12 4.5C12 4.5 7 10.6 7 14.3A5 5 0 0 0 17 14.3C17 10.6 12 4.5 12 4.5Z" fill="#38BDF8" opacity="0.22"/><path d="M12 5C12 5 7.5 10.8 7.5 14.2A4.5 4.5 0 0 0 16.5 14.2C16.5 10.8 12 5 12 5Z" fill="#F59E0B"/></svg>',
      gas: '<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;"><rect width="24" height="24" rx="12" fill="#091322"/><path d="M12.5 4.5C14 8.2 17 10.2 17 14A5 5 0 0 1 7 14C7 11.4 8.5 9.2 10.3 7.8C10.2 9.4 11 10.3 11.7 10.5C11.3 8.4 11.8 6.2 12.5 4.5Z" fill="#38BDF8"/></svg>'
    };

    window.__failedLogoUrls = window.__failedLogoUrls || new Set((() => {
      try { return JSON.parse(localStorage.getItem('cp_bad_logos_v2') || '[]'); } catch { return []; }
    })());
    window.__markFailedLogoUrl = (url) => {
      if (!url) return;
      window.__failedLogoUrls.add(url);
      try { localStorage.setItem('cp_bad_logos_v2', JSON.stringify(Array.from(window.__failedLogoUrls).slice(-300))); } catch {}
    };
    window.__hideLogoToBlank = (img) => {
      if (!img) return;
      img.style.display = 'none';
      const p = img.parentElement;
      if (p) {
        p.classList.remove('is-site-logo');
        p.classList.add('is-blank-icon');
        p.style.background = '#12151e';
        p.style.border = '1px solid #1e222d';
        p.style.padding = '0';
      }
    };
    window.__nextMarketLogo = (img) => {
      if (!img) return;
      if (img.src && window.__markFailedLogoUrl) window.__markFailedLogoUrl(img.src);
      const rawList = img.getAttribute('data-fallbacks') || '';
      const queue = rawList ? rawList.split('|').filter(Boolean) : [];
      while (queue.length > 0) {
        const nextUrl = queue.shift();
        if (!window.__failedLogoUrls || !window.__failedLogoUrls.has(nextUrl)) {
          img.setAttribute('data-fallbacks', queue.join('|'));
          img.src = nextUrl;
          return;
        }
      }
      window.__hideLogoToBlank(img);
    };
    window.__checkMarketLogo = (img) => {
      if (!img) return;
      // Google s2/favicons returns a generic 16x16 gray globe when a site has no real favicon.
      if (img.src && img.src.includes('google.com/s2/favicons') && img.naturalWidth > 0 && img.naturalWidth <= 16 && img.naturalHeight <= 16) {
        window.__nextMarketLogo(img);
      }
    };

    function getCryptoLogoCandidates(baseRaw) {
      const base = String(baseRaw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!base) return [];
      const lower = base.toLowerCase();
      return [
        `https://assets.coincap.io/assets/icons/${lower}@2x.png`,
        `https://s3-symbol-logo.tradingview.com/crypto/XTVC${base}.svg`,
        `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${lower}.png`
      ];
    }

    function getMarketLogoCandidates(sym) {
      if (!sym) return [];
      const raw = String(sym).trim().toUpperCase();
      const noSlash = raw.replace(/\//g, '');
      let urls = [];

      if (raw === 'BTC=F' || raw === 'MBT=F') {
        urls = getCryptoLogoCandidates('BTC');
      } else if (raw === 'ETH=F' || raw === 'MET=F') {
        urls = getCryptoLogoCandidates('ETH');
      } else if (noSlash.endsWith('USDT') || noSlash.endsWith('USDC') || noSlash.endsWith('FDUSD') || raw.startsWith('BINANCE_') || raw.includes('_PERP')) {
        let base = noSlash.replace('BINANCE_USDM:', '').replace('BINANCE_COINM:', '');
        base = base.replace(/_PERP$/, '').replace(/_\d{6}$/, '');
        if (base.endsWith('FDUSD')) base = base.slice(0, -5);
        else if (base.endsWith('USDT') || base.endsWith('USDC')) base = base.slice(0, -4);
        else if (base.endsWith('USD') && base.length > 4) base = base.slice(0, -3);
        urls = getCryptoLogoCandidates(base);
      } else if (typeof BINANCE_CRYPTO_LIST !== 'undefined' && BINANCE_CRYPTO_LIST.some(c => c.symbol === noSlash || c.symbol === (noSlash + 'USDT'))) {
        let base = noSlash.endsWith('FDUSD') ? noSlash.slice(0, -5) : (noSlash.endsWith('USDT') || noSlash.endsWith('USDC') ? noSlash.slice(0, -4) : noSlash);
        base = base.replace(/_PERP$/, '').replace(/_\d{6}$/, '');
        if (base.endsWith('BTC') && base.length > 3) base = base.slice(0, -3);
        else if (base.endsWith('ETH') && base.length > 3) base = base.slice(0, -3);
        else if (base.endsWith('EUR') && base.length > 3) base = base.slice(0, -3);
        else if (base.endsWith('GBP') && base.length > 3) base = base.slice(0, -3);
        urls = getCryptoLogoCandidates(base);
      } else {
        let domain = MARKET_BRAND_DOMAIN_MAP[raw];
        if (!domain && raw.endsWith('.NS')) domain = MARKET_BRAND_DOMAIN_MAP[raw.replace('.NS', '')];
        if (!domain) {
          const cleanSym = raw.replace(/[^A-Z0-9-]/g, '');
          if (MARKET_BRAND_DOMAIN_MAP[cleanSym]) domain = MARKET_BRAND_DOMAIN_MAP[cleanSym];
        }
        if (domain) {
          urls = [
            `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
            `https://icons.duckduckgo.com/ip3/${domain}.ico`
          ];
        }
      }
      return urls.filter(u => !window.__failedLogoUrls || !window.__failedLogoUrls.has(u));
    }

    function getMarketLogoUrl(sym) {
      const list = getMarketLogoCandidates(sym);
      return list.length > 0 ? list[0] : null;
    }

    function renderBlankMarketBadge(size = 20) {
      return `<span class="crypto-icon-badge is-blank-icon" style="width:${size}px;height:${size}px;background:#12151e;border:1px solid #1e222d;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" aria-hidden="true"></span>`;
    }

    function renderCountryFlagBadge(flagKey, size = 20, title = '') {
      const svg = COUNTRY_FLAGS_SVG[flagKey];
      if (!svg) return renderBlankMarketBadge(size);
      const t = title ? ` title="${escapeAlertHtml(title)}"` : '';
      return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"${t}>${svg}</span>`;
    }

    function renderDualCurrencyFlagBadge(baseCur, quoteCur, size = 20, title = '') {
      const f1 = COUNTRY_FLAGS_SVG[CURRENCY_FLAG_MAP[baseCur]];
      const f2 = COUNTRY_FLAGS_SVG[CURRENCY_FLAG_MAP[quoteCur]];
      if (!f1 && !f2) return renderBlankMarketBadge(size);
      if (f1 && !f2) return renderCountryFlagBadge(CURRENCY_FLAG_MAP[baseCur], size, title);
      if (!f1 && f2) return renderCountryFlagBadge(CURRENCY_FLAG_MAP[quoteCur], size, title);
      const sub = Math.max(12, Math.round(size * 0.68));
      const t = title ? ` title="${escapeAlertHtml(title)}"` : '';
      return `<span class="fx-dual-flag" style="width:${size}px;height:${size}px;"${t}><span class="fx-flag-back" style="width:${sub}px;height:${sub}px;">${f1}</span><span class="fx-flag-front" style="width:${sub}px;height:${sub}px;">${f2}</span></span>`;
    }

    function renderBrandImageBadge(candidates, altText = '', size = 20, isSiteLogo = false) {
      if (!candidates || candidates.length === 0) return renderBlankMarketBadge(size);
      const primary = candidates[0];
      const rest = candidates.slice(1).join('|');
      const cls = isSiteLogo ? 'crypto-icon-badge brand-logo-badge is-site-logo' : 'crypto-icon-badge brand-logo-badge';
      const bg = isSiteLogo ? '#ffffff' : '#12151e';
      const pad = isSiteLogo ? 'padding:2px;' : '';
      return `<span class="${cls}" style="width:${size}px;height:${size}px;background:${bg};${pad}position:relative;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                <img src="${primary}" alt="${escapeAlertHtml(altText)}" loading="lazy" class="market-brand-img"
                     data-fallbacks="${escapeAlertHtml(rest)}"
                     onload="window.__checkMarketLogo&&window.__checkMarketLogo(this);"
                     onerror="window.__nextMarketLogo?window.__nextMarketLogo(this):(this.style.display='none');"
                     style="width:100%;height:100%;border-radius:50%;object-fit:contain;display:block;" />
              </span>`;
    }

    function renderMarketIconHtml(symbol, size = 20, _fallbackText = '', _fallbackBg = '#12151e') {
      if (!symbol) return renderBlankMarketBadge(size);
      const meta = (typeof getMarketMeta === 'function') ? getMarketMeta(symbol) : null;
      const disp = (meta && meta.display) ? meta.display : (symbol || '');
      const u = String(symbol || '').toUpperCase().trim();

      // 1. Global Benchmark & Sector Indices (Country Flag SVGs)
      const indexFlagMap = {
        '^GSPC': 'us', '^DJI': 'us', '^IXIC': 'us', '^NDX': 'us', '^RUT': 'us', '^VIX': 'us', 'DX-Y.NYB': 'us',
        '^FTSE': 'uk',
        '^GDAXI': 'germany', '^MDAXI': 'germany', '^TECDAX': 'germany',
        '^FCHI': 'france',
        '^STOXX50E': 'europe',
        'FTSEMIB.MI': 'italy',
        '^IBEX': 'spain',
        '^AEX': 'netherlands',
        '^SSMI': 'switzerland',
        '^N225': 'japan',
        '^HSI': 'hongkong',
        '000001.SS': 'china', '399001.SZ': 'china',
        '^TWII': 'taiwan',
        '^KS11': 'korea',
        '^AXJO': 'australia',
        '^NZ50': 'newzealand',
        '^STI': 'singapore',
        '^JKSE': 'indonesia',
        '^GSPTSE': 'canada',
        '^BVSP': 'brazil',
        '^MXX': 'mexico',
        '^TA125.TA': 'israel',
        '^TASI.SR': 'saudi',
        '^SET.BK': 'thailand',
        '^DFMGI': 'uae', '^ADI': 'uae',
        '^MERV': 'argentina',
        'BSE-BANK.BO': 'india', '^NSMIDCP': 'india'
      };
      if (u.startsWith('^NSE') || u.startsWith('^BSESN') || u.startsWith('^CNX') || u === '^INDIAVIX' || u === '^CRSLDX' || u.startsWith('NIFTY')) {
        return renderCountryFlagBadge('india', size, disp || u);
      }
      if (indexFlagMap[u]) {
        return renderCountryFlagBadge(indexFlagMap[u], size, disp || u);
      }

      // 2. Index, FX, Bond & Volatility Futures
      const futuresFlagMap = {
        'ES=F': 'us', 'NQ=F': 'us', 'YM=F': 'us', 'RTY=F': 'us',
        'MES=F': 'us', 'MNQ=F': 'us', 'MYM=F': 'us', 'M2K=F': 'us', 'VX=F': 'us',
        'NKD=F': 'japan', '6J=F': 'japan',
        'FDAX=F': 'germany', 'FGBL=F': 'germany',
        'FESX=F': 'europe', '6E=F': 'europe',
        '6B=F': 'uk', 'FLG=F': 'uk',
        '6A=F': 'australia', '6C=F': 'canada', '6S=F': 'switzerland',
        '^TNX': 'us', '^TYX': 'us', '^FVX': 'us', '^IRX': 'us',
        'ZN=F': 'us', 'ZB=F': 'us', 'ZF=F': 'us', 'ZT=F': 'us'
      };
      if (futuresFlagMap[u]) {
        return renderCountryFlagBadge(futuresFlagMap[u], size, disp || u);
      }

      // 3. Forex Pairs (Real Dual Overlapping Country Flags)
      if (u.endsWith('=X') || /^[A-Z]{3}\/[A-Z]{3}$/.test(u)) {
        const pair = u.replace('=X', '').replace('/', '');
        if (pair.length === 6) {
          return renderDualCurrencyFlagBadge(pair.slice(0, 3), pair.slice(3, 6), size, disp || pair);
        }
      }

      // 4. Physical Commodities (Crisp vector emblems for major metals & energy; clean blank otherwise)
      if (u === 'GC=F' || u === 'XAUUSD' || u === 'XAU/USD' || u === 'MGC=F') {
        return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" title="${escapeAlertHtml(disp)}">${COMMODITY_VECTOR_SVGS.gold}</span>`;
      }
      if (u === 'SI=F' || u === 'XAGUSD' || u === 'XAG/USD') {
        return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" title="${escapeAlertHtml(disp)}">${COMMODITY_VECTOR_SVGS.silver}</span>`;
      }
      if (u === 'HG=F') {
        return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" title="${escapeAlertHtml(disp)}">${COMMODITY_VECTOR_SVGS.copper}</span>`;
      }
      if (u === 'CL=F' || u === 'BZ=F' || u === 'MCL=F' || u === 'B0=F' || u === 'HO=F' || u === 'RB=F') {
        return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" title="${escapeAlertHtml(disp)}">${COMMODITY_VECTOR_SVGS.oil}</span>`;
      }
      if (u === 'NG=F') {
        return `<span class="crypto-icon-badge" style="width:${size}px;height:${size}px;background:transparent;overflow:hidden;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;" title="${escapeAlertHtml(disp)}">${COMMODITY_VECTOR_SVGS.gas}</span>`;
      }

      // 5. Real Crypto / Company / ETF Brand Logos (multi-CDN, blank if missing/failed — zero fake text)
      const candidates = getMarketLogoCandidates(symbol);
      if (candidates.length > 0) {
        const isSiteLogo = !candidates[0].includes('coincap.io') && !candidates[0].includes('tradingview.com/crypto');
        return renderBrandImageBadge(candidates, disp, size, isSiteLogo);
      }

      // 6. Clean blank placeholder when no real logo/icon exists
      return renderBlankMarketBadge(size);
    }

    const BROKER_DOMAIN_MAP = {
      binance: 'binance.com', bybit: 'bybit.com', okx: 'okx.com', delta: 'delta.exchange',
      coinbase: 'coinbase.com', coindcx: 'coindcx.com', bitget: 'bitget.com', kucoin: 'kucoin.com',
      exness: 'exness.com', icmarkets: 'icmarkets.com', xm: 'xm.com', oanda: 'oanda.com',
      pepperstone: 'pepperstone.com', fpmarkets: 'fpmarkets.com', fxcm: 'fxcm.com', ibkr: 'interactivebrokers.com',
      zerodha: 'zerodha.com', dhan: 'dhan.co', upstox: 'upstox.com', angelone: 'angelone.in',
      groww: 'groww.in', fyers: 'fyers.in', aliceblue: 'aliceblueonline.com', kotakneo: 'kotakneo.com'
    };

    function renderBrokerIconHtml(broker, size = 22) {
      const id = broker && broker.id ? String(broker.id).toLowerCase() : '';
      const domain = BROKER_DOMAIN_MAP[id];
      if (!domain) return renderBlankMarketBadge(size);
      const urls = [
        `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        `https://icons.duckduckgo.com/ip3/${domain}.ico`
      ].filter(u => !window.__failedLogoUrls || !window.__failedLogoUrls.has(u));
      return renderBrandImageBadge(urls, (broker && broker.name) || id, size, true);
    }

    function formatDisplaySymbol(sym) {
      if (!sym) return '';
      if (app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(sym)) {
        return formatSymbol(sym);
      }
      const meta = getMarketMeta(sym);
      if (meta) return meta.display || meta.symbol;
      const u = String(sym).toUpperCase();
      if (u.startsWith('BINANCE_USDM:')) {
        const s = u.slice('BINANCE_USDM:'.length);
        return s.endsWith('USDT') ? s.slice(0, -4) + '/USDT PERP' : (s.endsWith('USDC') ? s.slice(0, -4) + '/USDC PERP' : s + ' PERP');
      }
      if (u.startsWith('BINANCE_COINM:')) {
        return u.slice('BINANCE_COINM:'.length).replace('_PERP', ' PERP');
      }
      if (typeof formatMultiExchangeDisplay === 'function' && u.includes(':')) {
        const mx = formatMultiExchangeDisplay(sym);
        if (mx) return mx;
      }
      return formatSymbol(sym);
    }

    function isBinanceCryptoSymbol(sym) {
      const raw = String(sym || '').trim().toUpperCase().replace(/\//g, '');
      if (raw.startsWith('BINANCE_USDM:') || raw.startsWith('BINANCE_COINM:')) return true;
      if (BINANCE_CRYPTO_LIST.some(c => c.symbol === raw)) return true;
      if (typeof dynamicBinanceSet !== 'undefined' && dynamicBinanceSet.has(raw)) return true;
      return false;
    }

    // Broker Directory Lists (Crypto, Forex, Indian Brokers)
    const CRYPTO_BROKERS_LIST = [
      { id: 'binance', name: 'Binance', tag: 'Spot & Futures', icon: 'B', color: '#f3ba2f', textColor: '#0b0e14', category: 'Crypto' },
      { id: 'bybit', name: 'Bybit', tag: 'Derivatives', icon: 'BY', color: '#f7a600', textColor: '#0b0e14', category: 'Crypto' },
      { id: 'okx', name: 'OKX', tag: 'Global Exchange', icon: 'OK', color: '#2563eb', textColor: '#ffffff', category: 'Crypto' },
      { id: 'delta', name: 'Delta Exchange', tag: 'Crypto F&O', icon: 'Δ', color: '#0ea5e9', textColor: '#ffffff', category: 'Crypto', affiliateUrl: 'https://www.delta.exchange/?code=PTNODP' },
      { id: 'coinbase', name: 'Coinbase', tag: 'Spot Exchange', icon: 'C', color: '#0052ff', textColor: '#ffffff', category: 'Crypto' },
      { id: 'coindcx', name: 'CoinDCX', tag: 'India Crypto', icon: 'DX', color: '#16a34a', textColor: '#ffffff', category: 'Crypto', affiliateUrl: 'https://invite.coindcx.com/32581372' },
      { id: 'bitget', name: 'Bitget', tag: 'Perps & Copy', icon: 'BG', color: '#00b4d8', textColor: '#0b0e14', category: 'Crypto' },
      { id: 'kucoin', name: 'KuCoin', tag: 'Altcoins', icon: 'K', color: '#23af91', textColor: '#ffffff', category: 'Crypto' }
    ];

    const FOREX_BROKERS_LIST = [
      { id: 'exness', name: 'Exness', tag: 'MT4 / MT5', icon: 'EX', color: '#eab308', textColor: '#0b0e14', category: 'Forex' },
      { id: 'icmarkets', name: 'IC Markets', tag: 'Raw Spread', icon: 'IC', color: '#16a34a', textColor: '#ffffff', category: 'Forex' },
      { id: 'xm', name: 'XM Global', tag: 'MetaTrader', icon: 'XM', color: '#dc2626', textColor: '#ffffff', category: 'Forex' },
      { id: 'oanda', name: 'OANDA', tag: 'Regulated FX', icon: 'OA', color: '#089981', textColor: '#ffffff', category: 'Forex' },
      { id: 'pepperstone', name: 'Pepperstone', tag: 'cTrader / MT5', icon: 'PS', color: '#0284c7', textColor: '#ffffff', category: 'Forex' },
      { id: 'fpmarkets', name: 'FP Markets', tag: 'ECN Broker', icon: 'FP', color: '#2563eb', textColor: '#ffffff', category: 'Forex' },
      { id: 'fxcm', name: 'FXCM', tag: 'Forex CFD', icon: 'FX', color: '#4f46e5', textColor: '#ffffff', category: 'Forex' },
      { id: 'ibkr', name: 'Interactive Brokers', tag: 'Multi-Asset', icon: 'IB', color: '#b91c1c', textColor: '#ffffff', category: 'Forex' }
    ];

    const INDIAN_BROKERS_LIST = [
      { id: 'zerodha', name: 'Zerodha Kite', tag: 'NSE / BSE', icon: 'Z', color: '#387ed1', textColor: '#ffffff', category: 'India' },
      { id: 'dhan', name: 'Dhan', tag: 'TV Partner', icon: 'DH', color: '#089981', textColor: '#ffffff', category: 'India' },
      { id: 'upstox', name: 'Upstox', tag: 'Equities & F&O', icon: 'UP', color: '#7c3aed', textColor: '#ffffff', category: 'India' },
      { id: 'angelone', name: 'Angel One', tag: 'SmartAPI', icon: 'AO', color: '#ea580c', textColor: '#ffffff', category: 'India' },
      { id: 'groww', name: 'Groww', tag: 'Stocks / F&O', icon: 'GR', color: '#00d09c', textColor: '#0b0e14', category: 'India' },
      { id: 'fyers', name: 'Fyers', tag: 'API & Charts', icon: 'FY', color: '#2563eb', textColor: '#ffffff', category: 'India' },
      { id: 'aliceblue', name: 'Alice Blue', tag: 'ANT API', icon: 'AB', color: '#0284c7', textColor: '#ffffff', category: 'India' },
      { id: 'kotakneo', name: 'Kotak Neo', tag: 'NSE / MCX', icon: 'KN', color: '#dc2626', textColor: '#ffffff', category: 'India' }
    ];
