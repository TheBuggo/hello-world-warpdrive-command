const defaultApiBaseUrl = window.WARPDRIVE_API_BASE_URL?.startsWith('http')
  ? window.WARPDRIVE_API_BASE_URL
  : 'http://localhost:3000';

const queryApiBaseUrl = new URLSearchParams(window.location.search).get('api');
const apiBaseUrl = stripTrailingSlash(queryApiBaseUrl || defaultApiBaseUrl);

const elements = {
  apiBase: document.querySelector('#apiBase'),
  apiStatus: document.querySelector('#apiStatus'),
  cardsTimestamp: document.querySelector('#cardsTimestamp'),
  docsLink: document.querySelector('#docsLink'),
  echoInput: document.querySelector('#echoInput'),
  echoOutput: document.querySelector('#echoOutput'),
  environmentName: document.querySelector('#environmentName'),
  helloMessage: document.querySelector('#helloMessage'),
  openApiLink: document.querySelector('#openApiLink'),
  previewCards: document.querySelector('#previewCards'),
  refreshButton: document.querySelector('#refreshButton'),
  routeLinks: document.querySelector('#routeLinks'),
  sendEchoButton: document.querySelector('#sendEchoButton'),
  serviceName: document.querySelector('#serviceName'),
  uptimeValue: document.querySelector('#uptimeValue'),
  versionValue: document.querySelector('#versionValue')
};

const routes = [
  { label: 'Health', path: '/healthz' },
  { label: 'Hello', path: '/api/hello?name=WarpDrive' },
  { label: 'Status', path: '/api/status' },
  { label: 'Preview cards', path: '/api/preview-cards' },
  { label: 'OpenAPI', path: '/openapi.json' },
  { label: 'Docs', path: '/docs' }
];

initialize();

function initialize() {
  elements.apiBase.textContent = apiBaseUrl;
  elements.docsLink.href = `${apiBaseUrl}/docs`;
  elements.openApiLink.href = `${apiBaseUrl}/openapi.json`;
  elements.refreshButton.addEventListener('click', refreshPreview);
  elements.sendEchoButton.addEventListener('click', sendEchoPayload);
  renderRouteLinks();
  refreshPreview();
  window.setInterval(refreshPreview, 15000);
}

async function refreshPreview() {
  setStatus('pending', 'Checking API');

  try {
    const [hello, status, previewCards] = await Promise.all([
      getJson('/api/hello?name=WarpDrive'),
      getJson('/api/status'),
      getJson('/api/preview-cards')
    ]);

    renderHello(hello);
    renderStatus(status);
    renderCards(previewCards);
    setStatus('online', 'API Online');
  } catch (error) {
    setStatus('offline', 'API Offline');
    elements.helloMessage.textContent =
      error instanceof Error ? error.message : 'The backend did not respond.';
  }
}

async function sendEchoPayload() {
  elements.echoOutput.textContent = 'Sending...';

  let payload;
  try {
    payload = JSON.parse(elements.echoInput.value);
  } catch {
    elements.echoOutput.textContent = 'The request body is not valid JSON.';
    return;
  }

  try {
    const response = await fetch(`${apiBaseUrl}/api/echo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const responseBody = await response.json();
    elements.echoOutput.textContent = JSON.stringify(responseBody, null, 2);
  } catch (error) {
    elements.echoOutput.textContent =
      error instanceof Error ? error.message : 'The echo request failed.';
  }
}

async function getJson(path) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}`);
  }

  return response.json();
}

function renderHello(payload) {
  elements.helloMessage.textContent = `${payload.message} Request ${payload.requestId.slice(0, 8)} reached the API.`;
}

function renderStatus(payload) {
  elements.serviceName.textContent = payload.service;
  elements.environmentName.textContent = payload.environment;
  elements.versionValue.textContent = payload.version;
  elements.uptimeValue.textContent = `${payload.uptimeSeconds}s`;
}

function renderCards(payload) {
  elements.cardsTimestamp.textContent = formatTime(payload.generatedAt);
  elements.previewCards.innerHTML = '';

  payload.cards.forEach(card => {
    const cardElement = document.createElement('section');
    cardElement.className = `preview-card ${card.tone}`;

    const title = document.createElement('h3');
    title.textContent = card.title;

    const value = document.createElement('p');
    value.textContent = card.value;

    cardElement.append(title, value);
    elements.previewCards.append(cardElement);
  });
}

function renderRouteLinks() {
  elements.routeLinks.innerHTML = '';

  routes.forEach(route => {
    const link = document.createElement('a');
    link.href = `${apiBaseUrl}${route.path}`;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = route.label;
    elements.routeLinks.append(link);
  });
}

function setStatus(tone, label) {
  elements.apiStatus.className = `status-pill ${tone}`;
  elements.apiStatus.textContent = label;
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(value));
}

function stripTrailingSlash(value) {
  return value.replace(/\/+$/, '');
}
