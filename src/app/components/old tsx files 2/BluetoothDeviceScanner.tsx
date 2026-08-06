import { useState } from 'react';
import { Bluetooth, Watch, Loader2, CheckCircle2, AlertCircle, Smartphone } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

interface DiscoveredDevice {
  id: string;
  name: string;
  bluetoothDevice: BluetoothDevice;
}

interface BluetoothDeviceScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onDeviceConnect: (device: BluetoothDevice) => void;
  onDemoMode: () => void;
}

export function BluetoothDeviceScanner({ isOpen, onClose, onDeviceConnect, onDemoMode }: BluetoothDeviceScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<'filtered' | 'all'>('filtered');

  const isSecureContext = window.isSecureContext;
  const hasBluetoothAPI = 'bluetooth' in navigator;

  const startScanning = async (mode: 'filtered' | 'all' = scanMode) => {
    setIsScanning(true);
    setError(null);
    setDevices([]);
    setScanMode(mode);

    // Check if Web Bluetooth API is available
    if (!hasBluetoothAPI) {
      setError('Web Bluetooth is not supported in this browser. Please use Chrome, Edge, or Opera.');
      setIsScanning(false);
      return;
    }

    // Check for secure context
    if (!isSecureContext) {
      setError('Bluetooth requires HTTPS. Deploy this app to a secure site or use localhost for development.');
      setIsScanning(false);
      return;
    }

    try {
      let requestOptions: RequestDeviceOptions;

      if (mode === 'all') {
        // Scan for all devices - better for Xiaomi/Redmi watches
        requestOptions = {
          acceptAllDevices: true,
          optionalServices: [
            'heart_rate',
            'battery_service',
            'device_information',
            'generic_access',
            'generic_attribute',
            '0000fee0-0000-1000-8000-00805f9b34fb', // Xiaomi service
            '0000fee1-0000-1000-8000-00805f9b34fb', // Xiaomi service
            '00001800-0000-1000-8000-00805f9b34fb', // Generic Access
            '00001801-0000-1000-8000-00805f9b34fb', // Generic Attribute
          ]
        };
      } else {
        // Filtered scan - standard heart rate devices
        requestOptions = {
          filters: [
            { services: ['heart_rate'] },
            { namePrefix: 'Redmi' },
            { namePrefix: 'Mi' },
            { namePrefix: 'Xiaomi' },
            { namePrefix: 'Watch' },
            { namePrefix: 'Band' },
            { namePrefix: 'Fit' }
          ],
          optionalServices: [
            'heart_rate',
            'battery_service',
            'device_information',
            '0000fee0-0000-1000-8000-00805f9b34fb', // Xiaomi service
            '0000fee1-0000-1000-8000-00805f9b34fb', // Xiaomi service
          ]
        };
      }

      // Request Bluetooth device
      const device = await navigator.bluetooth.requestDevice(requestOptions);

      // Add discovered device to list
      const discoveredDevice: DiscoveredDevice = {
        id: device.id,
        name: device.name || 'Unknown Device',
        bluetoothDevice: device
      };

      setDevices([discoveredDevice]);
      setIsScanning(false);
    } catch (err: any) {
      if (err.name === 'NotFoundError') {
        setError('No devices found. Make sure your Smartwatch is nearby, unlocked, and Bluetooth is enabled.');
      } else if (err.name === 'NotSupportedError') {
        setError('Web Bluetooth is not supported. Try using Chrome or Edge browser.');
      } else if (err.name === 'SecurityError') {
        setError('Bluetooth access requires HTTPS. Deploy to a secure site or use localhost.');
      } else if (err.name === 'NotAllowedError') {
        setError('Bluetooth permission was denied. Please allow Bluetooth access and try again.');
      } else {
        setError(`Error: ${err.message}`);
      }
      setIsScanning(false);
    }
  };

  const handleDeviceSelect = (device: DiscoveredDevice) => {
    onDeviceConnect(device.bluetoothDevice);
    onClose();
  };

  const handleDemoMode = () => {
    onDemoMode();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto sm:rounded-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Bluetooth className="w-6 h-6 text-primary" />
            Connect Smartwatch
          </DialogTitle>
          <DialogDescription>
            {isSecureContext && hasBluetoothAPI 
              ? 'Choose a scan mode below to find your device.'
              : 'Use Demo Mode to explore the app with simulated data.'}
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          {/* HTTPS Warning */}
          {!isSecureContext && (
            <div className="mb-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-900 dark:text-amber-100 mb-1">
                  HTTPS Required
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
                  Real Bluetooth requires HTTPS. Use Demo Mode or deploy to a secure site.
                </p>
              </div>
            </div>
          )}

          {/* Browser Support Warning */}
          {!hasBluetoothAPI && (
            <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-2xl flex gap-3">
              <AlertCircle className="w-5 h-5 text-destructive dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-destructive dark:text-red-400 mb-1">
                  Bluetooth Not Supported
                </p>
                <p className="text-xs text-destructive/80 dark:text-red-400/90">
                  Please use Chrome, Edge, or Opera browser. Safari doesn't support Web Bluetooth.
                </p>
              </div>
            </div>
          )}

          {/* Redmi Watch Instructions */}
          {isSecureContext && hasBluetoothAPI && (
            <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl">
              <div className="flex gap-3">
                <Smartphone className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                    How to Find Your Smartwatch Device
                  </p>
                  <ol className="text-xs text-blue-800/80 dark:text-blue-200/80 space-y-1.5 list-decimal list-inside">
                    <li>Open <strong>Settings → Bluetooth</strong> on your watch to see its name</li>
                    <li>Look for devices with names like "Redmi", "Mi Band", or "Xiaomi"</li>
                    <li>Keep your watch unlocked and screen awake during pairing</li>
                    <li>Turn off other nearby Bluetooth devices to reduce clutter</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Scan Buttons */}
          {!isScanning && devices.length === 0 && isSecureContext && hasBluetoothAPI && (
            <button
              onClick={() => startScanning('filtered')}
            className="w-full mb-3 bg-primary text-primary-foreground py-4 px-6 rounded-xl hover:opacity-90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Bluetooth className="w-5 h-5" />
              Scan for Smartwatch
            </button>
          )}

          {/* Demo Mode Button */}
          <button
            onClick={handleDemoMode}
          className="w-full bg-muted/50 text-muted-foreground py-3 px-6 rounded-xl hover:bg-muted transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm border border-border"
          >
            <Watch className="w-4 h-4" />
            Use Demo Mode Instead
          </button>

          {/* Scanning State */}
          {isScanning && (
            <div className="text-center py-8 mt-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
              <p className="text-sm text-muted-foreground mb-3">
                Scanning for smartwatches...
              </p>
              
              {/* Browser Popup Explanation */}
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 max-w-sm mx-auto">
                <p className="text-xs font-medium text-foreground mb-2">
                  📱 Browser Device Picker
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A popup will appear showing all nearby Bluetooth devices with their names. 
                  "<strong className="text-foreground">Locate</strong>" your brand/model (e.g. "Redmi Watch 2 Lite") and select it to connect. If you don't see your watch, make sure it's unlocked, awake, and Bluetooth is enabled.
                </p>
              </div>
            </div>
          )}

          {/* Device List */}
          {devices.length > 0 && (
            <div className="space-y-3 mt-4">
              <p className="text-sm font-medium mb-3">Available Devices</p>
              {devices.map((device) => (
                <button
                  key={device.id}
                  onClick={() => handleDeviceSelect(device)}
                  className="w-full bg-muted/50 hover:bg-muted rounded-2xl p-4 transition-all active:scale-[0.98] flex items-center gap-4"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Watch className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-medium">{device.name}</div>
                    <p className="text-xs text-muted-foreground">Tap to connect</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                </button>
              ))}
              <button
                onClick={() => startScanning(scanMode)}
                className="w-full bg-muted/30 text-muted-foreground py-3 px-4 rounded-xl hover:bg-muted/50 transition-all active:scale-[0.98] text-sm"
              >
                Scan Again
              </button>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-destructive/5 border border-destructive/20 rounded-3xl p-6 mt-4 text-center flex flex-col items-center">
              <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center mb-3 -rotate-3 shadow-inner">
                <AlertCircle className="w-7 h-7 text-destructive dark:text-red-400" />
              </div>
              <p className="text-sm text-destructive dark:text-red-400 font-medium mb-1">Connection Issue</p>
              <p className="text-xs text-destructive/80 dark:text-red-400/90">{error}</p>
            </div>
          )}

          {/* Instructions */}
          <div className="mt-6 p-4 bg-muted/30 rounded-xl">
            <p className="text-xs text-muted-foreground mb-2 font-medium">
              {isSecureContext && hasBluetoothAPI ? 'Compatibility Notes:' : 'Demo Mode Info:'}
            </p>
            <ul className="text-xs text-muted-foreground space-y-1">
              {isSecureContext && hasBluetoothAPI ? (
                <>
                  <li>• Some watches use proprietary protocols</li>
                  <li>• Keep your Wearable App (Xiaomi, Redmi, Mi Band, and etc.) running in background</li>
                  <li>• Make sure watch is unlocked and awake</li>
                </>
              ) : (
                <>
                  <li>• Simulated heart rate data (60-90 BPM)</li>
                  <li>• All features work without hardware</li>
                  <li>• Perfect for testing and demos</li>
                </>
              )}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}