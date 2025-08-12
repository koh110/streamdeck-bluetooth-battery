import streamDeck, {
	action,
	SingletonAction,
	type KeyDownEvent,
	type SendToPluginEvent,
	type JsonValue,
	type WillAppearEvent,
} from "@elgato/streamdeck";
import type { Settings } from "../type";
import {
	getBluetoothDevices,
	getDeviceDetails,
	getBluetoothDeviceBatteryPercentage,
} from "../lib/powershell";

async function getDeviceBatteryLevel(settings: Settings): Promise<number> {
	const deviceInstanceId = settings.deviceInstanceId;
	if (!deviceInstanceId) {
		return 0;
	}
	const deviceDetails = await getDeviceDetails(deviceInstanceId);
	const battery = await getBluetoothDeviceBatteryPercentage(deviceDetails);
	return battery ?? 0;
}

/**
 * An example action class that displays a count that increments by one each time the button is pressed.
 */
@action({ UUID: "com.koh110.bluetooth-battery.bluetooth-battery" })
export class BluetoothBattery extends SingletonAction<Settings> {
	override async onKeyDown(ev: KeyDownEvent<Settings>) {
		if (ev.payload.settings.deviceInstanceId) {
			const battery = await getDeviceBatteryLevel(ev.payload.settings);
			const svg = meter(battery);
			ev.action.setImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
			ev.action.setTitle(`${battery}%`);
		}
	}

	override async onWillAppear(ev: WillAppearEvent<Settings>) {
		if (ev.payload.settings.deviceInstanceId) {
			const battery = await getDeviceBatteryLevel(ev.payload.settings);
			const svg = meter(battery);
			ev.action.setImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
			ev.action.setTitle(`${battery}%`);
		}
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, Settings>) {
		if (
			ev.payload instanceof Object &&
			"event" in ev.payload &&
			ev.payload.event === "getDevices"
		) {
			const devices = await getBluetoothDevices();
			const items = devices.map((device) => ({
				label: device.Name,
				value: device.InstanceId,
			}));
			streamDeck.ui.current?.sendToPropertyInspector({
				event: "getDevices",
				items,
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
