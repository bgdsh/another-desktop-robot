(function () {
  const envInfo = document.getElementById('envInfo');
  const envHint = document.getElementById('envHint');
  const configInfo = document.getElementById('configInfo');
  const secretStatus = document.getElementById('secretStatus');
  const micStatus = document.getElementById('micStatus');
  const corsStatus = document.getElementById('corsStatus');
  const asrOutput = document.getElementById('asrOutput');
  const logEl = document.getElementById('log');
  const micBtn = document.getElementById('micBtn');
  const asrBtn = document.getElementById('asrBtn');
  const corsBtn = document.getElementById('corsBtn');
  const runAllBtn = document.getElementById('runAllBtn');
  const clearLogBtn = document.getElementById('clearLogBtn');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  function setStatus(el, type, text) {
    el.className = 'status ' + type;
    el.querySelector('span:last-child').textContent = text;
  }

  function appendDl(dl, label, value) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    dl.append(dt, dd);
  }

  function log(message, data) {
    const time = new Date().toLocaleTimeString();
    const body = data === undefined ? message : `${message}\n${safeJson(data)}`;
    logEl.textContent += `[${time}] ${body}\n\n`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function safeJson(value) {
    return JSON.stringify(value, function (key, val) {
      if (/key|token|authorization/i.test(key) && typeof val === 'string') {
        return maskSecret(val);
      }
      return val;
    }, 2);
  }

  function maskSecret(value) {
    if (!value) return '';
    if (value.length <= 8) return '***';
    return value.slice(0, 4) + '...' + value.slice(-4) + ` (${value.length} chars)`;
  }

  function readAnthropicBaseUrl() {
    try {
      if (typeof ANTHROPIC_BASE_URL !== 'undefined') return ANTHROPIC_BASE_URL;
    } catch (err) {}
    return window.ANTHROPIC_BASE_URL || window.MINIMAX_ANTHROPIC_BASE_URL || '';
  }

  function readAnthropicApiKey() {
    try {
      if (typeof ANTHROPIC_API_KEY !== 'undefined') return ANTHROPIC_API_KEY;
    } catch (err) {}
    return window.ANTHROPIC_API_KEY || window.MINIMAX_API_KEY || '';
  }

  function getConfig() {
    const baseUrl = String(readAnthropicBaseUrl() || '').replace(/\/+$/, '');
    const apiKey = String(readAnthropicApiKey() || '');
    return {
      baseUrl,
      apiKey,
      model: window.MINIMAX_TEST_MODEL || 'MiniMax-M2.7',
    };
  }

  function isLocalhost(hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  }

  function isPrivateLan(hostname) {
    return /^10\./.test(hostname)
      || /^192\.168\./.test(hostname)
      || /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);
  }

  function renderEnvironment() {
    const source = window.location.href;
    const host = window.location.hostname || '(file)';
    const protocol = window.location.protocol;
    const secure = window.isSecureContext;

    appendDl(envInfo, 'URL', source);
    appendDl(envInfo, '协议', protocol);
    appendDl(envInfo, '主机', host);
    appendDl(envInfo, '安全上下文', secure ? '是' : '否');
    appendDl(envInfo, '麦克风 API', navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? '存在' : '不存在');
    appendDl(envInfo, '浏览器 ASR', SpeechRecognition ? '存在' : '不存在');

    if (secure) {
      envHint.textContent = '当前来源是安全上下文，浏览器允许请求麦克风权限。';
    } else if (isLocalhost(host)) {
      envHint.textContent = 'localhost 通常可用麦克风；如果你用手机访问电脑局域网 IP，这里可能会变成非安全上下文。';
    } else if (isPrivateLan(host)) {
      envHint.textContent = '局域网 IP 在手机 Chrome 上可能无法使用麦克风。若失败，改用 HTTPS、本机 localhost，或临时启用 Chrome 的 insecure origin 白名单。';
    } else {
      envHint.textContent = '当前来源可能无法使用麦克风。建议用 HTTPS 或 localhost 测试。';
    }
  }

  function renderConfig() {
    const config = getConfig();
    configInfo.textContent = '';
    appendDl(configInfo, 'Base URL', config.baseUrl || '未找到');
    appendDl(configInfo, 'API Key', config.apiKey ? maskSecret(config.apiKey) : '未找到');
    appendDl(configInfo, '测试模型', config.model);

    if (!config.baseUrl || !config.apiKey) {
      setStatus(secretStatus, 'bad', '没有从 js/secrets.js 读到 ANTHROPIC_BASE_URL 或 ANTHROPIC_API_KEY');
      return false;
    }

    setStatus(secretStatus, 'ok', '已读到 MiniMax Anthropic 兼容配置');
    return true;
  }

  async function testMicrophone() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus(micStatus, 'bad', '当前浏览器没有 getUserMedia');
      log('麦克风测试失败：浏览器没有 navigator.mediaDevices.getUserMedia');
      return false;
    }

    setStatus(micStatus, 'info', '正在请求权限');
    log('开始请求麦克风权限');

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tracks = stream.getAudioTracks();
      setStatus(micStatus, 'ok', `麦克风可用：${tracks[0] ? tracks[0].label || '已授权' : '已授权'}`);
      log('麦克风权限通过', {
        trackCount: tracks.length,
        labels: tracks.map(track => track.label || '(no label)'),
      });
      return true;
    } catch (err) {
      setStatus(micStatus, 'bad', `${err.name || 'Error'}：${err.message || '麦克风不可用'}`);
      log('麦克风权限失败', { name: err.name, message: err.message });
      return false;
    } finally {
      if (stream) stream.getTracks().forEach(track => track.stop());
    }
  }

  function testAsr() {
    return new Promise((resolve) => {
      if (!SpeechRecognition) {
        asrOutput.textContent = '当前浏览器没有 SpeechRecognition / webkitSpeechRecognition。';
        log('ASR 测试失败：浏览器没有 Web Speech API');
        resolve(false);
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.lang = 'zh-CN';
      recognition.interimResults = true;
      recognition.continuous = false;

      let finalText = '';
      let settled = false;
      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        recognition.abort();
        asrOutput.textContent = 'ASR 超时。请确认手机 Chrome 是否允许语音识别服务。';
        log('ASR 测试超时');
        resolve(false);
      }, 12000);

      asrOutput.textContent = '请对手机说一句话。';
      log('开始浏览器 ASR 测试');

      recognition.onresult = (event) => {
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += text;
          else interimText += text;
        }
        asrOutput.textContent = finalText || interimText || '正在听...';
      };

      recognition.onerror = (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        asrOutput.textContent = `ASR 失败：${event.error}`;
        log('ASR 测试失败', { error: event.error, message: event.message });
        resolve(false);
      };

      recognition.onend = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        const text = finalText || asrOutput.textContent;
        const ok = !!text && text !== '请对手机说一句话。' && text !== '正在听...';
        asrOutput.textContent = ok ? `识别结果：${text}` : 'ASR 结束，但没有识别到文本。';
        log(ok ? 'ASR 测试通过' : 'ASR 没有识别到文本', { text });
        resolve(ok);
      };

      try {
        recognition.start();
      } catch (err) {
        settled = true;
        clearTimeout(timeoutId);
        asrOutput.textContent = `ASR 启动失败：${err.message}`;
        log('ASR 启动失败', { name: err.name, message: err.message });
        resolve(false);
      }
    });
  }

  async function testMiniMaxCors() {
    const config = getConfig();
    if (!config.baseUrl || !config.apiKey) {
      setStatus(corsStatus, 'bad', '缺少 MiniMax 配置');
      log('MiniMax CORS 测试跳过：缺少配置');
      return false;
    }

    const url = `${config.baseUrl}/v1/messages`;
    setStatus(corsStatus, 'info', '正在发送请求');
    log('开始 MiniMax CORS/API 测试', {
      url,
      model: config.model,
      apiKey: config.apiKey,
    });

    try {
      const startedAt = performance.now();
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: 16,
          messages: [
            {
              role: 'user',
              content: '只回复 pong',
            },
          ],
        }),
      });
      const elapsed = Math.round(performance.now() - startedAt);
      const text = await response.text();
      let payload = text;

      try {
        payload = JSON.parse(text);
      } catch (err) {}

      if (!response.ok) {
        setStatus(corsStatus, 'warn', `浏览器已连通，但 API 返回 HTTP ${response.status}`);
        log('MiniMax 请求到达 API，但返回非 2xx', {
          status: response.status,
          elapsedMs: elapsed,
          response: payload,
        });
        return false;
      }

      setStatus(corsStatus, 'ok', `CORS/API 可用，用时 ${elapsed}ms`);
      log('MiniMax CORS/API 测试通过', {
        status: response.status,
        elapsedMs: elapsed,
        response: payload,
      });
      return true;
    } catch (err) {
      setStatus(corsStatus, 'bad', '请求失败，可能是 CORS、网络或域名问题');
      log('MiniMax 请求失败', {
        name: err.name,
        message: err.message,
        hint: '如果控制台出现 CORS 字样，就需要本地代理；如果是 Failed to fetch，也可能是网络或证书问题。',
      });
      return false;
    }
  }

  async function runAll() {
    runAllBtn.disabled = true;
    micBtn.disabled = true;
    asrBtn.disabled = true;
    corsBtn.disabled = true;
    try {
      renderConfig();
      await testMicrophone();
      await testMiniMaxCors();
      log('全部自动测试结束。ASR 需要单独点击，因为它通常要求明确的用户手势。');
    } finally {
      runAllBtn.disabled = false;
      micBtn.disabled = false;
      asrBtn.disabled = false;
      corsBtn.disabled = false;
    }
  }

  micBtn.addEventListener('click', testMicrophone);
  asrBtn.addEventListener('click', testAsr);
  corsBtn.addEventListener('click', testMiniMaxCors);
  runAllBtn.addEventListener('click', runAll);
  clearLogBtn.addEventListener('click', () => {
    logEl.textContent = '';
  });

  renderEnvironment();
  renderConfig();
  setStatus(micStatus, navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? 'info' : 'bad',
    navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? '浏览器支持麦克风 API' : '浏览器不支持麦克风 API');
  setStatus(corsStatus, 'info', '点击按钮开始测试');
})();
