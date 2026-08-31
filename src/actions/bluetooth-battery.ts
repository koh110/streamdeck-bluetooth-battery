import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type JsonValue,
	type KeyDownEvent,
	type SendToPluginEvent,
	SingletonAction,
	type WillAppearEvent,
} from "@elgato/streamdeck";
import {
	getBluetoothDeviceBatteryPercentage,
	getBluetoothDevices,
} from "../lib/powershell";
import type { Settings } from "../type";

type Action = WillAppearEvent<Settings>["action"];

async function updateBattery(action: Action, settings: Settings) {
	if (!settings.deviceContainerId) {
		return false;
	}

	try {
		const battery = await getBluetoothDeviceBatteryPercentage(
			settings.deviceContainerId,
		);
		await action.setImage(
			`data:image/svg+xml,${encodeURIComponent(meter(battery))}`,
		);
		await action.setTitle(`${battery}%`);
		return true;
	} catch (error) {
		streamDeck.logger.error("Failed to read Bluetooth battery level", error);
		await action.setImage(`data:image/svg+xml,${encodeURIComponent(meter(0))}`);
		await action.setTitle("--");
		return false;
	}
}

@action({ UUID: "com.koh110.bluetooth-battery.bluetooth-battery" })
export class BluetoothBattery extends SingletonAction<Settings> {
	override async onKeyDown(ev: KeyDownEvent<Settings>) {
		if (!(await updateBattery(ev.action, ev.payload.settings))) {
			await ev.action.showAlert();
		}
	}

	override async onWillAppear(ev: WillAppearEvent<Settings>) {
		await updateBattery(ev.action, ev.payload.settings);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<Settings>) {
		await updateBattery(ev.action, ev.payload.settings);
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, Settings>) {
		if (
			!(
				ev.payload instanceof Object &&
				"event" in ev.payload &&
				ev.payload.event === "getDevices"
			)
		) {
			return;
		}

		try {
			const devices = await getBluetoothDevices();
			const items = devices.map((device) => {
				return {
					label: device.Name,
					value: device.ContainerId,
				};
			});
			await streamDeck.ui.current?.sendToPropertyInspector({
				event: "getDevices",
				items,
			});
		} catch (error) {
			streamDeck.logger.error("Failed to list Bluetooth devices", error);
			await streamDeck.ui.current?.sendToPropertyInspector({
				event: "getDevices",
				items: [],
			});
		}
	}
}

function meter(percent: number) {
	const size = 144;
	const color = "#547fe4";
	const radius = size / 2;
	const strokeWidth = 10;
	const innerRadius = radius - strokeWidth / 2;
	const circumference = innerRadius * 2 * Math.PI;
	const arc = circumference * (270 / 360);
	const strokeDashArray = `${arc} ${circumference}`;
	const transform = `rotate(135, ${radius}, ${radius})`;
	const offset = arc - (percent / 100) * arc;
	return `<svg width="${size}" height="${size}">
    <circle
      cx="${radius}"
      cy="${radius}"
      fill="transparent"
      r="${innerRadius}"
      stroke="gray"
      stroke-width="${strokeWidth}"
      stroke-dasharray="${strokeDashArray}"
      transform="${transform}"
    ></circle>
    <circle
      cx="${radius}"
      cy="${radius}"
      fill="transparent"
      r="${innerRadius}"
      stroke="${color}"
      stroke-linecap="round"
      stroke-width="${strokeWidth}"
      stroke-dasharray="${strokeDashArray}"
      stroke-dashoffset="${offset}"
      transform="${transform}"
    ></circle>
  </svg>`.replace(/\s+/g, " ");
}
