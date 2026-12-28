import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { deviceState } from '$lib/stores/device.svelte';
import { batchPush } from '$lib/stores/batchPush.svelte';
import { decodeParamValue, encodeParamValue } from '$lib/utils/device';
import SchemaItemRenderer from './SchemaItemRenderer.svelte';

describe('numeric schema options', () => {
	const deviceId = 'precision-test';
	const key = 'TestOption';

	afterEach(() => {
		vi.restoreAllMocks();
		delete deviceState.deviceValues[deviceId];
		delete deviceState.onlineStatuses[deviceId];
	});

	it.each([
		{ step: 0.001, value: 0.01, label: '0.010', next: 0.011 },
		{ step: 0.001, value: 0.005, label: '0.005', next: 0.006 },
		{ step: 0.01, value: 0.005, label: '0.005', next: 0.015 },
		{ step: 0.01, value: 0.29, label: '0.29', next: 0.3 },
		{ step: 0.01, value: 0.1 + 0.05, label: '0.15', next: 0.16 },
		{ step: 0.1, value: 0.2, label: '0.20', next: 0.3 },
		{ step: 1, value: 2, label: '2', next: 3 }
	])('round-trips $value with a step of $step', async ({ step, value, label, next }) => {
		const type = step < 1 ? 'Float' : 'Int';
		const enqueue = vi.spyOn(batchPush, 'enqueue').mockImplementation(() => {});
		const decoded = decodeParamValue({ key, type, value: btoa(String(value)) });
		deviceState.deviceValues[deviceId] = { [key]: decoded };
		deviceState.onlineStatuses[deviceId] = 'online';
		const item = { key, title: 'Test option', widget: 'option' as const, min: 0, max: 5, step };

		render(SchemaItemRenderer, { deviceId, item });
		expect(decoded).toBe(value);
		await expect.element(page.getByText(label, { exact: true })).toBeVisible();
		expect(enqueue).not.toHaveBeenCalled();

		await page.getByRole('button', { name: 'Increase Test option' }).click();
		expect(enqueue).toHaveBeenLastCalledWith(deviceId, key, next, value, type);
		const saved = encodeParamValue({ key, type, value: deviceState.deviceValues[deviceId][key] });
		expect(saved).toBe(btoa(String(next)));

		await page.getByRole('button', { name: 'Decrease Test option' }).click();
		expect(enqueue).toHaveBeenLastCalledWith(deviceId, key, Number(label), next, type);
		await expect.element(page.getByText(label, { exact: true })).toBeVisible();
	});
});
