import assert from "node:assert/strict";
import test from "node:test";
import { parseBluetoothDevices } from "../src/lib/powershell.ts";

test("parses a single Bluetooth device returned by ConvertTo-Json", () => {
	assert.deepEqual(
		parseBluetoothDevices(
			'{"Name":"Keyboard","ContainerId":"{11111111-1111-1111-1111-111111111111}"}',
		),
		[
			{
				Name: "Keyboard",
				ContainerId: "{11111111-1111-1111-1111-111111111111}",
			},
		],
	);
});

test("parses multiple Bluetooth devices and ignores malformed entries", () => {
	assert.deepEqual(
		parseBluetoothDevices(
			'[{"Name":"Mouse","ContainerId":"mouse-id"},{"Name":4,"ContainerId":"invalid"},{"Name":"Keyboard","ContainerId":"keyboard-id"}]',
		),
		[
			{ Name: "Mouse", ContainerId: "mouse-id" },
			{ Name: "Keyboard", ContainerId: "keyboard-id" },
		],
	);
});

test("parses an empty PowerShell response as no devices", () => {
	assert.deepEqual(parseBluetoothDevices(""), []);
});
