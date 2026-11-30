// eslint-disable-next-line import/no-unassigned-import
import 'webext-base-css';
import './options.css';
import optionsStorage from './options-storage.js';

const api = globalThis.browser ?? globalThis.chrome;
const siteOrigin = 'https://ntforum.net/*';
const permissionSection = document.querySelector('#permission-section');
const grantButton = document.querySelector('#grant-permission');
const permissionStatus = document.querySelector('#permission-status');

async function refreshPermissionStatus() {
	if (!api?.permissions) {
		permissionSection.hidden = true;
		return;
	}

	const granted = await api.permissions.contains({origins: [siteOrigin]});
	permissionSection.hidden = granted;
	permissionStatus.textContent = granted
		? ''
		: 'Firefox needs site access for the content script to run.';
}

async function requestPermission() {
	permissionStatus.textContent = 'Requesting access…';

	try {
		const granted = await api.permissions.request({origins: [siteOrigin]});
		permissionStatus.textContent = granted
			? 'Access granted. Reload the forum page.'
			: 'Access was not granted. You can also enable it in about:addons → Permissions.';
		await refreshPermissionStatus();
	} catch (error) {
		permissionStatus.textContent = `Could not request access: ${error.message}`;
	}
}

async function init() {
	await optionsStorage.syncForm('#options-form');
	await refreshPermissionStatus();
}

grantButton.addEventListener('click', requestPermission);
init();
