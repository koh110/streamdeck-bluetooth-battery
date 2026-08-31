import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const batteryPropertyKey = "{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2";

export type BluetoothDevice = {
	Name: string;
	ContainerId: string;
};

function quotePowerShellLiteral(value: string) {
	return `'${value.replaceAll("'", "''")}'`;
}

async function execPowerShell(command: string) {
	const { stdout } = await execFileAsync(
		"powershell.exe",
		["-NoProfile", "-NonInteractive", "-Command", command],
		{
			encoding: "utf8",
			windowsHide: true,
		},
	);
	return stdout.trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

export function parseBluetoothDevices(json: string) {
	if (!json) {
		return [];
	}

	const parsed: unknown = JSON.parse(json);
	const values = Array.isArray(parsed) ? parsed : [parsed];
	const devices: BluetoothDevice[] = [];

	for (const value of values) {
		if (
			isRecord(value) &&
			typeof value.Name === "string" &&
			typeof value.ContainerId === "string"
		) {
			devices.push({
				Name: value.Name,
				ContainerId: value.ContainerId,
			});
		}
	}

	return devices;
}

export async function getBluetoothDevices() {
	const output = await execPowerShell(`
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Get-PnpDevice -Class Bluetooth -PresentOnly |
  Where-Object { $_.CompatibleID -like '*GENERIC*DEVICE*' } |
  ForEach-Object {
    $containerId = Get-PnpDeviceProperty -InstanceId $_.InstanceId -KeyName 'DEVPKEY_Device_ContainerId' -ErrorAction Stop
    [PSCustomObject]@{
      Name = $_.FriendlyName
      ContainerId = [string]$containerId.Data
    }
  } |
  ConvertTo-Json -Compress
`);

	return parseBluetoothDevices(output);
}

export async function getBluetoothDeviceBatteryPercentage(
	deviceContainerId: string,
) {
	const containerId = quotePowerShellLiteral(deviceContainerId);
	const output = await execPowerShell(`
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$containerId = ${containerId}
$device = Get-PnpDevice -Class Bluetooth -PresentOnly |
  Where-Object { $_.CompatibleID -like '*GENERIC*DEVICE*' } |
  Where-Object {
    $property = Get-PnpDeviceProperty -InstanceId $_.InstanceId -KeyName 'DEVPKEY_Device_ContainerId' -ErrorAction Stop
    [string]$property.Data -eq $containerId
  } |
  Select-Object -First 1

if ($null -eq $device) {
  throw "Bluetooth device container not found: $containerId"
}

$battery = Get-PnpDeviceProperty -InstanceId $device.InstanceId -KeyName '${batteryPropertyKey}' -ErrorAction Stop
[int]$battery.Data
`);

	const battery = Number(output);
	if (!Number.isInteger(battery) || battery < 0 || battery > 100) {
		throw new Error(`Invalid Bluetooth battery percentage: ${output}`);
	}

	return battery;
}
