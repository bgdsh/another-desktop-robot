export type MoveDirection = 'left' | 'right' | 'up' | 'down' | 'forward' | 'backward';

export type HardwareCommand =
  | { type: 'pan_tilt.move'; direction: MoveDirection; amount: number }
  | { type: 'car.drive'; direction: MoveDirection; speed: number; durationMs: number }
  | { type: 'car.stop' };

export async function sendHardwareCommand(endpoint: string, command: HardwareCommand) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });

  if (!response.ok) {
    throw new Error(`Hardware command failed: HTTP ${response.status}`);
  }

  return response.json();
}
