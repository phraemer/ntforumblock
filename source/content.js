import optionsStorage from './options-storage.js';

const logPrefix = '[NTForum Troll Blocker]';
const api = globalThis.browser ?? globalThis.chrome;

function log(...arguments_) {
	console.log(logPrefix, ...arguments_);
}

function logError(...arguments_) {
	console.error(logPrefix, ...arguments_);
}

const manifest = api?.runtime?.getManifest?.();

log('content.js starting', {
	url: location.href,
	readyState: document.readyState,
	extensionId: api?.runtime?.id,
	extensionName: manifest?.name,
	extensionVersion: manifest?.version,
});

globalThis.addEventListener?.('error', event => {
	logError('Uncaught error', event.error ?? event.message);
});

globalThis.addEventListener?.('unhandledrejection', event => {
	logError('Unhandled promise rejection', event.reason);
});

document.documentElement.dataset.ntforumTrollBlocker = 'running';

function parseTrollList(value) {
	return String(value || '')
		.split(',')
		.map(name => name.trim().toLowerCase())
		.filter(Boolean);
}

let lastLoggedTrollList;

async function getSettings() {
	const options = await optionsStorage.getAll();
	const settings = {
		trolls: parseTrollList(options.trollList),
		threadTitle: String(options.threadTitle || 'Blocked'),
		messageContent: String(options.messageContent || ''),
	};

	if (options.trollList !== lastLoggedTrollList) {
		lastLoggedTrollList = options.trollList;
		log('Loaded options', {
			rawTrollList: options.trollList,
			parsedTrolls: settings.trolls,
			threadTitle: settings.threadTitle,
			messageContent: settings.messageContent,
		});
	}

	return settings;
}

function findTroll(text, trolls) {
	const haystack = String(text || '').toLowerCase();
	return trolls.find(troll => haystack.includes(troll));
}

function getThreadAuthor(header) {
	return header
		.querySelector('.thread-header-text.truncate-header')
		?.textContent.trim() ?? '';
}

let updateCount = 0;
let lastScanLog = 0;

function logPageScan(settings) {
	const now = Date.now();
	if (now - lastScanLog < 1000) {
		return;
	}

	lastScanLog = now;
	const headers = [...document.querySelectorAll('.thread-header')];
	const author = document.querySelector('.post-container .post-author');
	const authorLink = author?.querySelector('a.link-text');

	log('Scanning page', {
		update: updateCount,
		url: location.href,
		trolls: settings.trolls,
		threadCount: headers.length,
		threads: headers.slice(0, 50).map(header => {
			const link = header.querySelector('a.link-text');
			return {
				author: getThreadAuthor(header),
				title: link?.textContent.trim(),
				matchedTroll:
					findTroll(getThreadAuthor(header), settings.trolls) ?? null,
			};
		}),
		selectedPostAuthor:
			authorLink?.textContent.trim()
			?? author?.textContent.trim().replaceAll(/\s+/g, ' '),
		selectedPostAuthorHref: authorLink?.getAttribute('href') ?? null,
	});
}

function replaceThreadTitles(settings) {
	for (const header of document.querySelectorAll('.thread-header')) {
		const authorText = getThreadAuthor(header);
		const matchedTroll = findTroll(authorText, settings.trolls);
		if (!matchedTroll) {
			continue;
		}

		const link = header.querySelector('a.link-text');
		if (!link) {
			continue;
		}

		if (link.textContent !== settings.threadTitle) {
			log('Replacing thread title', {
				matchedTroll,
				author: authorText,
				oldTitle: link.textContent.trim(),
			});
			link.textContent = settings.threadTitle;
		}
	}
}

function replaceSelectedPostText(settings) {
	const author = document.querySelector('.post-container .post-author');
	const message = document.querySelector('.post-container .post-message');
	if (!author || !message) {
		return;
	}

	const authorLink = author.querySelector('a.link-text');
	const authorText = authorLink?.textContent || author.textContent;
	const authorHref = authorLink?.getAttribute('href') || '';
	const matchedTroll = findTroll(`${authorText} ${authorHref}`, settings.trolls);

	if (!matchedTroll) {
		return;
	}

	if (message.textContent !== settings.messageContent) {
		log('Replacing post text', {
			matchedTroll,
			authorText,
			authorHref,
			oldMessage: message.textContent.slice(0, 200),
		});
		message.textContent = settings.messageContent;
	}
}

let updateTimer;
let isUpdating = false;
let updatePending = false;

async function update() {
	if (isUpdating) {
		updatePending = true;
		return;
	}

	isUpdating = true;
	try {
		updateCount++;
		const settings = await getSettings();
		logPageScan(settings);
		replaceThreadTitles(settings);
		replaceSelectedPostText(settings);
	} catch (error) {
		logError('Update failed', error);
	} finally {
		isUpdating = false;

		if (updatePending) {
			updatePending = false;
			scheduleUpdate(0);
		}
	}
}

function scheduleUpdate(delay = 50) {
	clearTimeout(updateTimer);
	updateTimer = setTimeout(update, delay);
}

// The forum is a Knockout.js single-page app, so content is rendered and
// replaced after load. Re-run whenever the DOM changes or the user selects a
// different post/reply.
const observer = new MutationObserver(() => scheduleUpdate());
observer.observe(document.documentElement, {
	childList: true,
	subtree: true,
	characterData: true,
});

document.addEventListener('click', () => scheduleUpdate(0), true);

if (api?.storage?.onChanged) {
	api.storage.onChanged.addListener((changes, areaName) => {
		log('Storage changed', {areaName, keys: Object.keys(changes)});
		scheduleUpdate(0);
	});
}

log('content.js loaded; scheduling first scan');
scheduleUpdate(0);
