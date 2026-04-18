import { useState } from 'react';
import { Bluetooth, Watch, Loader2, X, CheckCircle2, AlertCircle, Smartphone } from 'lucide-react';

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
        setError('No devices found. Make sure your Redmi Watch 5 is nearby, unlocked, and Bluetooth is enabled.');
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-3">
            <Bluetooth className="w-6 h-6 text-primary" />
            <h2 className="text-xl">Connect Smartwatch</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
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
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-destructive mb-1">
                  Bluetooth Not Supported
                </p>
                <p className="text-xs text-destructive/80">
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
                    How to Find Your Redmi Watch 5
                  </p>
                  <ol className="text-xs text-blue-800/80 dark:text-blue-200/80 space-y-1.5 list-decimal list-inside">
                    <li>Open <strong>Settings → Bluetooth</strong> on your watch to see its name</li>
                    <li>Look for devices with names like "Redmi", "Mi Band", or "Watch"</li>
                    <li><strong>Many devices show as "Unknown"</strong> - this is normal!</li>
                    <li>Try each "Unknown" device until you find your watch</li>
                    <li>Keep your watch unlocked and screen awake during pairing</li>
                    <li>Turn off other nearby Bluetooth devices to reduce clutter</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          <p className="text-sm text-muted-foreground mb-6">
            {isSecureContext && hasBluetoothAPI 
              ? 'Choose a scan mode below to find your device.'
              : 'Use Demo Mode to explore the app with simulated data.'}
          </p>

          {/* Scan Buttons */}
          {!isScanning && devices.length === 0 && isSecureContext && hasBluetoothAPI && (
            <div className="space-y-3 mb-3">
              <button
                onClick={() => startScanning('all')}
                className="w-full bg-primary text-primary-foreground py-4 px-6 rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <Bluetooth className="w-5 h-5" />
                Scan All Devices
                <span className="text-xs bg-primary-foreground/20 px-2 py-0.5 rounded-full ml-1">
                  Recommended
                </span>
              </button>
              
              <button
                onClick={() => startScanning('filtered')}
                className="w-full bg-muted/70 text-foreground py-3 px-6 rounded-xl hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Watch className="w-4 h-4" />
                Scan Standard Devices Only
              </button>
            </div>
          )}

          {/* Demo Mode Button */}
          <button
            onClick={handleDemoMode}
            className="w-full bg-muted/50 text-muted-foreground py-3 px-6 rounded-xl hover:bg-muted transition-colors flex items-center justify-center gap-2 text-sm border border-border"
          >
            <Watch className="w-4 h-4" />
            Use Demo Mode Instead
          </button>

          {/* Scanning State */}
          {isScanning && (
            <div className="text-center py-8 mt-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
              <p className="text-sm text-muted-foreground mb-3">
                {scanMode === 'all' ? 'Scanning for all nearby devices...' : 'Scanning for smartwatches...'}
              </p>
              
              {/* Browser Popup Explanation */}
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 max-w-sm mx-auto">
                <p className="text-xs font-medium text-foreground mb-2">
                  📱 Browser Device Picker
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A popup will appear showing all nearby Bluetooth devices with their names. 
                  Look for "<strong className="text-foreground">Redmi Watch 5</strong>" or your watch's name in the list.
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
                  className="w-full bg-muted/50 hover:bg-muted rounded-2xl p-4 transition-colors flex items-center gap-4"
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
                className="w-full bg-muted/30 text-muted-foreground py-3 px-4 rounded-xl hover:bg-muted/50 transition-colors text-sm"
              >
                Scan Again
              </button>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4 mt-4">
              <p className="text-sm text-destructive mb-2">{error}</p>
              {isSecureContext && hasBluetoothAPI && (
                <div className="space-y-2 mt-3">
                  <button
                    onClick={() => startScanning('all')}
                    className="w-full bg-destructive/20 text-destructive py-2 px-4 rounded-lg hover:bg-destructive/30 transition-colors text-sm"
                  >
                    Try Scanning All Devices
                  </button>
                  <button
                    onClick={handleDemoMode}
                    className="w-full bg-muted/50 text-muted-foreground py-2 px-4 rounded-lg hover:bg-muted transition-colors text-sm"
                  >
                    Use Demo Mode
                  </button>
                </div>
              )}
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
                  <li>• Redmi/Xiaomi watches may need "Scan All Devices"</li>
                  <li>• Some watches use proprietary protocols</li>
                  <li>• Keep Xiaomi Wear app running in background</li>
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
      </div>
    </div>
  );
}