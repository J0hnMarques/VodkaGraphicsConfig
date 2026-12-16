import type { HardwareInfo } from '@types/settings';

export class HardwareMonitor {
  private static intervalId: number | null = null;
  private static listeners: Array<(info: HardwareInfo) => void> = [];

  static async startMonitoring(intervalMs: number = 2000): Promise<void> {
    if (this.intervalId) return;

    // Initial read
    await this.updateHardwareInfo();

    this.intervalId = window.setInterval(async () => {
      await this.updateHardwareInfo();
    }, intervalMs);
  }

  static stopMonitoring(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  static subscribe(listener: (info: HardwareInfo) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }

  private static async updateHardwareInfo(): Promise<void> {
    try {
      // Try to invoke Tauri command for hardware info
      const { invoke } = await import('@tauri-apps/api/core');
      const info = await invoke<HardwareInfo>('get_hardware_info');
      this.listeners.forEach(l => l(info));
    } catch (e) {
      // Fallback: mock data for development
      console.warn('Hardware monitoring not available via Tauri, using mock');
      this.listeners.forEach(l => l(this.getMockHardwareInfo()));
    }
  }

  private static getMockHardwareInfo(): HardwareInfo {
    return {
      gpuName: 'NVIDIA GeForce RTX 4090',
      gpuMemoryTotal: 24576,
      gpuMemoryFree: 18432,
      gpuMemoryUsed: 6144,
      gpuUtilization: 45,
      gpuTemperature: 62,
      cpuName: 'AMD Ryzen 9 7950X3D',
      cpuUtilization: 23,
      cpuTemperature: 48,
      cpuCores: 16,
      cpuThreads: 32,
      ramTotal: 65536,
      ramFree: 42381,
      ramUsed: 23155,
      vramTotal: 24576,
      vramFree: 18432,
      vramUsed: 6144,
      lastUpdate: new Date(),
    };
  }
}