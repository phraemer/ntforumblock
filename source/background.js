// eslint-disable-next-line import/no-unassigned-import
import './options-storage.js';

const logPrefix = '[NTForum Troll Blocker]';
const api = globalThis.browser ?? globalThis.chrome;
const siteOrigin = 'https://ntforum.net/*';

async function logHostPermission() {
	try {
		const granted = await api.permissions.contains({origins: [siteOrigin]});
		console.log(logPrefix, 'Host permission granted:', granted);
	} catch (error) {
		console.error(logPrefix, 'Could not check host permission:', error);
	}
}

logHostPermission();
api.permissions?.onAdded.addListener(logHostPermission);
api.permissions?.onRemoved.addListener(logHostPermission);
