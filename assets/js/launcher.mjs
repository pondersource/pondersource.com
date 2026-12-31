import { discoverLWS } from './lws-discovery.mjs';
import { emptyState, readState, mergeStates, updateApp, openLocalStore } from './launcher-storage.mjs';
import { storageApiKeys } from './launcher-config.mjs';
import { setupAtomicLauncher } from './launcher-atomic-ui.mjs';

const $ = id => document.getElementById(id);
const catalog = new Map();
document.querySelectorAll('#store-panel .app-card').forEach(card => {
  const button = card.querySelector('.install-app');
  const id = card.dataset.appId;
  catalog.set(id, {
    id, name: card.querySelector('h3').textContent,
    description: card.querySelector('p').textContent,
    url: button.dataset.baseHref,
    allowsRemoteStorageHandoff: button.dataset.storageHandoff !== 'none',
    icon: card.querySelector('.app-icon').getAttribute('src'), button, card,
    storages: (card.dataset.storages || '').split(' ').filter(Boolean)
  });
  button.addEventListener('click', () => changeApp(id, 'install'));
});

// Preserve the storage-first flow without handing the address fragment to the
// library, which would otherwise immediately redirect to authorization.
const params = new URLSearchParams(location.hash.slice(1));
let storageFirstAccount = (params.get('remotestorage') || '').trim();
if (storageFirstAccount) {
  params.delete('remotestorage');
  history.replaceState(null, '', location.pathname + location.search + (params.size ? '#' + params : ''));
}

let rs;
let launcher;
let atomicLibrary;
let localStore;
let localState = emptyState();
let state = emptyState();
let ready = false;
let busy = false;
let epoch = 0;
let mode = 'local';
let queue = Promise.resolve();
let guestExport;
let showAllApps = false;
let filteredStorage = '';
const localReady = openLocalStore().then(store => {
  localStore = store;
});

const guestData = {
  accept: 'application/json,.json',
  async export() {
    await localReady;
    await queue;
    const body = JSON.stringify(await localStore.read());
    guestExport = body;
    return { filename: 'pondersource-app-library.json', type: 'application/json', body };
  },
  async beforeConnect() {
    await localReady;
    await queue;
    const saved = await localStore.read();
    if (saved.apps.length && JSON.stringify(saved) !== guestExport) {
      throw new Error('Export your app library before connecting Nextgraph. Export again if you change it.');
    }
  },
  async import(file) {
    if (file.size > 50 * 1024 * 1024) throw new Error('App library files must be smaller than 50 MiB.');
    const parsed = JSON.parse(await file.text());
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.apps)) throw new Error('Choose a Ponder Source app library file.');
    const imported = readState(parsed);
    await localReady;
    const generation = epoch;
    const operation = queue.then(async () => {
      if (!ready || generation !== epoch) throw new Error('The selected library changed. Import again after it opens.');
      const save = async () => {
        const saved = await readCurrent();
        if (generation !== epoch) throw new Error('The selected library changed. Import again after it opens.');
        const merged = mergeStates(state, saved, imported);
        await writeCurrent(merged);
        if (generation !== epoch) throw new Error('The selected library changed. Your export file has been kept.');
        state = merged;
        render();
      };
      if (mode === 'local' && navigator.locks) await navigator.locks.request('pondersource-launcher', save);
      else await save();
    });
    queue = operation.catch(error => showError(error.message || String(error)));
    await operation;
    return { message: 'Imported your app library on this device. Keep your export file until remote recovery is verified.' };
  }
};

function showError(message) {
  $('library-error').textContent = message;
  $('library-error').hidden = !message;
  $('retry-library').hidden = !message;
}

function enqueue(task) {
  const generation = epoch;
  queue = queue.then(task).catch(error => {
    if (generation !== epoch) return;
    console.error('App library:', error);
    showError('Could not save or load your app library. ' + (error?.message || String(error)) + ' Please try again.');
  });
  return queue;
}

function currentAccount() {
  if (mode === 'atomic') return '';
  // Google/Dropbox email addresses are not remoteStorage discovery addresses.
  if (rs?.connected) return rs.backend === 'remotestorage' ? rs.remote.userAddress : '';
  return storageFirstAccount;
}

function appHref(app) {
  const account = app.allowsRemoteStorageHandoff ? currentAccount() : '';
  return account ? app.url + '#remotestorage=' + encodeURIComponent(account) : app.url;
}

function providerName() {
  if (mode === 'atomic') return 'Atomic';
  return { googledrive: 'Google Drive', dropbox: 'Dropbox', onedrive: 'OneDrive', solid: 'Solid', lws: 'LWS', atomic: 'Atomic', nextgraph: 'NextGraph', remotestorage: 'remoteStorage' }[rs?.backend] || 'remoteStorage';
}

function connectedStorage() {
  if (mode === 'atomic') return 'atomic';
  return mode === 'remote' && rs?.connected ? rs.backend : '';
}

// The store shows the apps that work with the connected storage. Without a
// connection, or with a storage that no app lists, it shows all of them.
function filterStore() {
  const storage = connectedStorage();
  if (storage !== filteredStorage) {
    filteredStorage = storage;
    showAllApps = false;
  }
  const apps = [...catalog.values()];
  const matching = apps.filter(app => app.storages.includes(storage));
  const active = matching.length > 0 && matching.length < apps.length;
  for (const app of apps) {
    const mismatch = active && !app.storages.includes(storage);
    app.card.hidden = mismatch && !showAllApps;
    let note = app.card.querySelector('.storage-note');
    if (mismatch && !note) {
      note = storageNote();
      app.card.querySelector('.app-links').before(note);
    } else if (!mismatch) note?.remove();
  }
  $('storage-filter').hidden = !active;
  if (!active) return;
  const name = providerName();
  const text = showAllApps ? 'Showing all ' + apps.length + ' apps. ' + matching.length + ' of them work with ' + name + '.' :
    'Showing the ' + matching.length + ' of ' + apps.length + ' apps that work with ' + name + ', your connected storage.';
  if ($('storage-filter-text').textContent !== text) $('storage-filter-text').textContent = text;
  $('storage-filter-toggle').textContent = showAllApps ? 'Show only apps for ' + name : 'Show all apps';
}

function storageNote() {
  const note = document.createElement('p');
  note.className = 'storage-note';
  note.textContent = 'Does not work with ' + providerName() + '.';
  return note;
}

function render() {
  const installed = state.apps.filter(entry => entry.installed && catalog.has(entry.id));
  $('installed-count').textContent = '(' + installed.length + ')';
  $('empty-library').hidden = !ready || installed.length > 0;
  $('installed-apps').replaceChildren();
  $('recent-list').replaceChildren();
  for (const app of catalog.values()) {
    const isInstalled = installed.some(entry => entry.id === app.id);
    app.button.textContent = isInstalled ? 'Installed' : 'Install app';
    app.button.disabled = !ready || busy || isInstalled;
  }
  filterStore();
  for (const entry of installed) {
    const app = catalog.get(entry.id);
    const card = document.createElement('article');
    card.className = 'app-card';
    card.dataset.appId = app.id;
    const image = document.createElement('img');
    image.src = app.icon;
    image.alt = '';
    image.className = 'app-icon';
    const title = document.createElement('h3');
    title.textContent = app.name;
    const description = document.createElement('p');
    description.textContent = app.description;
    const actions = document.createElement('div');
    actions.className = 'app-links';
    const launch = launchLink(app, 'btn btn-primary');
    launch.textContent = 'Launch ' + app.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-secondary';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + app.name + ' from your launcher');
    remove.disabled = !ready || busy;
    remove.addEventListener('click', () => changeApp(app.id, 'remove'));
    actions.append(launch, remove);
    card.append(image, title, description);
    // Keep an installed app visible, and say why its data will not be there.
    if (!$('storage-filter').hidden && !app.storages.includes(connectedStorage())) card.append(storageNote());
    card.append(actions);
    $('installed-apps').append(card);
  }
  const recent = installed.filter(entry => entry.lastOpened > 0)
    .sort((a, b) => b.lastOpened - a.lastOpened).slice(0, 8);
  for (const entry of recent) {
    const app = catalog.get(entry.id);
    const li = document.createElement('li');
    const link = launchLink(app, 'recent-app');
    const image = document.createElement('img');
    image.src = app.icon;
    image.alt = '';
    const text = document.createElement('span');
    text.textContent = app.name;
    link.append(image, text);
    li.append(link);
    $('recent-list').append(li);
  }
  $('recent-apps').hidden = recent.length === 0;
  $('copy-device-apps').hidden = mode === 'local' || !localState.apps.some(entry => entry.installed && catalog.has(entry.id));
  $('copy-device-apps').disabled = !ready || busy;
}

function launchLink(app, className) {
  const link = document.createElement('a');
  link.href = appHref(app);
  link.target = '_blank';
  link.rel = 'noopener';
  link.className = className;
  const record = event => {
    if (event.type === 'auxclick' && event.button !== 1) return;
    if (!ready) { event.preventDefault(); return; }
    changeApp(app.id, 'launch');
  };
  link.addEventListener('click', record);
  link.addEventListener('auxclick', record);
  return link;
}

async function readCurrent() {
  if (mode === 'local') return localStore.read();
  if (mode === 'atomic') return atomicLibrary.read();
  // Default maxAge fetches the document when the initial sync is incomplete.
  // Never treat a missing cache entry as an empty remote library.
  return readState(await launcher.getObject('installed-apps'));
}

async function writeCurrent(next) {
  if (mode === 'local') {
    await localStore.write(next);
    localState = next;
  } else if (mode === 'atomic') {
    await atomicLibrary.write(next);
  } else {
    await launcher.storeObject('installed-apps', 'installed-apps', structuredClone(next));
  }
}

function changeApp(id, action) {
  if (!ready || !catalog.has(id)) return;
  const generation = epoch;
  busy = true;
  render();
  enqueue(async () => {
    try {
      if (generation !== epoch) return;
      const save = async () => {
        const saved = await readCurrent();
        if (generation !== epoch) return;
        const next = updateApp(mergeStates(state, saved), id, action);
        await writeCurrent(next);
        if (generation !== epoch) return;
        state = next;
        showError('');
        $('library-message').textContent = action === 'install' ? catalog.get(id).name + ' installed. Find it in My apps.' :
          action === 'remove' ? catalog.get(id).name + ' removed from your launcher.' : '';
      };
      // Serialize local read/modify/write across tabs as well as this window.
      if (mode === 'local' && navigator.locks) await navigator.locks.request('pondersource-launcher', save);
      else await save();
    } finally {
      if (generation === epoch) {
        busy = false;
        render();
      }
    }
  });
}

function switchLibrary(remote) {
  // A stalled account request must not hold up reopening the device library.
  if (!remote && mode === 'remote') queue = Promise.resolve();
  const generation = ++epoch;
  ready = false;
  busy = false;
  state = emptyState();
  mode = atomicLibrary ? 'atomic' : remote ? 'remote' : 'local';
  $('library-message').textContent = '';
  $('storage-status').textContent = 'Opening your app library…';
  render();
  enqueue(async () => {
    if (!remote) {
      await localReady;
      localState = await localStore.read();
    }
    if (generation !== epoch) return;
    const loaded = await readCurrent();
    if (generation !== epoch) return;
    state = loaded;
    if (!remote) localState = loaded;
    ready = true;
    showError('');
    $('storage-status').textContent = mode === 'atomic'
      ? 'Your app library is saved to your Atomic drive.'
      : remote ? 'Your app library is connected to ' + providerName() + '. Changes sync when online.' :
        'Your apps are saved on this device. Connect your storage to use a library across devices.';
    render();
  });
}

function selectTab(store, focus = false) {
  for (const [id, selected] of [['library', !store], ['store', store]]) {
    const tab = $(id + '-tab');
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(id + '-panel').hidden = !selected;
    if (selected && focus) tab.focus();
  }
}
$('library-tab').addEventListener('click', () => selectTab(false));
$('store-tab').addEventListener('click', () => selectTab(true));
$('browse-apps').addEventListener('click', () => selectTab(true, true));
document.querySelector('.launcher-tabs').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  selectTab(event.key === 'Home' ? false : event.key === 'End' ? true : $('library-tab').getAttribute('aria-selected') === 'true', true);
});
$('storage-filter-toggle').addEventListener('click', () => {
  showAllApps = !showAllApps;
  render();
});
$('retry-library').addEventListener('click', () => switchLibrary(mode !== 'local'));
window.addEventListener('focus', () => {
  if ((mode === 'local' || mode === 'atomic') && ready && !busy) switchLibrary(mode === 'atomic');
});
$('copy-device-apps').addEventListener('click', () => {
  const generation = epoch;
  busy = true;
  render();
  enqueue(async () => {
    try {
      await localReady;
      localState = await localStore.read();
      const saved = await readCurrent();
      if (generation !== epoch || mode === 'local') return;
      let next = mergeStates(state, saved);
      for (const entry of localState.apps.filter(app => app.installed)) next = updateApp(next, entry.id, 'install');
      await writeCurrent(next);
      if (generation !== epoch) return;
      state = next;
      showError('');
      $('library-message').textContent = 'Your device’s apps were copied to this account.';
    } finally {
      if (generation === epoch) {
        busy = false;
        render();
      }
    }
  });
});

function connectionError(message) {
  $('rs-login-error').textContent = message;
  $('rs-login-error').hidden = !message;
}
function signedOut() {
  if (atomicLibrary) return;
  storageFirstAccount = '';
  connectionError('');
  switchLibrary(false);
}

// Initialize local storage even if remoteStorage.js fails to load.
switchLibrary(false);
try {
  rs = new RemoteStorage({ modules: [{ name: 'launcher', builder(client) {
    return { exports: { getObject: client.getObject.bind(client), storeObject: client.storeObject.bind(client), on: client.on.bind(client), declareType: client.declareType.bind(client) } };
  } }] });
  rs.access.claim('launcher', 'rw');
  rs.on('features-loaded', () => {
    // The pinned rs.js build leaves other tabs' IndexedDB handles open when
    // disconnect deletes the cache. Let that deletion finish in the caller.
    const database = rs.local?.db;
    database?.addEventListener?.('versionchange', () => database.close(), { once: true });
  });
  rs.caching.enable('/launcher/');
  // The production CI pin may still be an older rs.js build during rollout.
  rs.setApiKeys(Object.fromEntries(Object.entries(storageApiKeys).filter(([name])=>name!=='onedrive'||rs.onedrive)));
  launcher = rs.launcher;
  launcher.declareType('installed-apps', {
    type: 'object', properties: {
      version: { type: 'number', enum: [1] },
      apps: { type: 'array', items: {
        type: 'object', properties: {
          id: { type: 'string' }, installed: { type: 'boolean' },
          updatedAt: { type: 'number' }, lastOpened: { type: 'number' }
        }, required: ['id', 'installed', 'updatedAt', 'lastOpened']
      } }
    }, required: ['version', 'apps']
  });
  const widget = new Widget(rs, {
    solidProviders: { allowAnyProvider: true }, skipInitial: true, leaveOpen: true,
    guestData,
  });
  widget.attach('launcher-storage-widget');
  const lwsPanel = document.querySelector('#launcher-storage-widget .rs-box-lws .rs-content');
  if (lwsPanel) {
    const tools = $('lws-discovery-tools');
    lwsPanel.append(tools);
    tools.hidden = false;
  }
  const restoreAtomic = setupAtomicLauncher({
    widget,
    connect(library) {
      atomicLibrary = library;
      storageFirstAccount = '';
      connectionError('');
      switchLibrary(true);
    },
    disconnect() {
      atomicLibrary = undefined;
      connectionError('');
      switchLibrary(!!rs.connected);
    },
    mayConnect: () => !rs.connected,
    onError: connectionError
  });
  void restoreAtomic();
  if (storageFirstAccount) {
    widget.rsAddressInput.value = storageFirstAccount;
    widget.setState('sign-in');
  }
  document.querySelectorAll('#launcher-storage-widget .rs-disconnect').forEach(button => {
    button.addEventListener('click', () => {
      // Invalidate outstanding account work before asynchronous disconnect cleanup.
      storageFirstAccount = '';
      ++epoch;
      ready = false;
      $('storage-status').textContent = 'Disconnecting storage…';
      render();
    }, true);
  });
  rs.on('connected', () => {
    if (atomicLibrary) return;
    connectionError('');
    switchLibrary(true);
  });
  rs.on('not-connected', () => {
    if (rs.backend === 'solid' && rs.solid?.getPodURLs() != null) return;
    signedOut();
  });
  rs.on('disconnected', signedOut);
  rs.on('error', error => {
    if (atomicLibrary) return;
    connectionError(error.name === 'DiscoveryError' ? 'Could not find storage for that address. Please check it and try again.' :
      'Storage is unavailable. Your saved apps are kept; please reconnect or try again.');
  });
  rs.on('sync-done', result => {
    // A failed request can recover on the next cycle. Keep real failures
    // visible, but clear the connection warning after a completed sync.
    if (result.completed && rs.connected && !atomicLibrary) connectionError('');
  });
  launcher.on('change', event => {
    if (event.relativePath !== 'installed-apps' || event.origin === 'window' || mode !== 'remote' || !ready) return;
    const generation = epoch;
    enqueue(async () => {
      if (generation !== epoch) return;
      const remote = readState(event.newValue);
      const merged = mergeStates(state, remote);
      if (JSON.stringify(merged) !== JSON.stringify(remote)) await writeCurrent(merged);
      if (generation !== epoch) return;
      state = merged;
      render();
    });
  });
} catch (error) {
  console.error('Storage connection:', error);
  connectionError('Storage connections are unavailable. You can still use apps saved on this device.');
}

const lwsForm = $('lws-discovery-form');
let lwsRequest;
lwsForm.addEventListener('submit', async event => {
  event.preventDefault();
  lwsRequest?.abort();
  const request = new AbortController();
  lwsRequest = request;
  const button = $('lws-discover-btn');
  const status = $('lws-discovery-status');
  const result = $('lws-discovery-result');
  button.disabled = true;
  button.textContent = 'Finding storage…';
  status.textContent = 'Looking up LWS storage…';
  result.replaceChildren();
  try {
    const found = await discoverLWS($('lws-address').value.trim(), {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)])
    });
    if (lwsRequest !== request) return;
    const fields = [
      ['Storage', found.storage],
      ['Storage root', found.root],
      ...found.authorizationServers.map(url => ['Authorization server', url])
    ];
    for (const [name, url] of fields) {
      const label = document.createElement('dt');
      label.textContent = name;
      const value = document.createElement('dd');
      const link = document.createElement('a');
      link.href = url;
      link.textContent = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      value.append(link);
      result.append(label, value);
    }
    status.textContent = found.authorizationServers.length ?
      'LWS storage and sign-in service found.' :
      'LWS storage found. No sign-in service was advertised.';
  } catch (error) {
    if (lwsRequest !== request) return;
    status.textContent = error.name === 'TimeoutError' ? 'LWS discovery timed out. Please try again.' :
      'Could not discover LWS storage. ' + (error.message || 'Check the address and browser access permissions.');
  } finally {
    if (lwsRequest === request) {
      button.disabled = false;
      button.textContent = 'Find LWS storage';
    }
  }
});
