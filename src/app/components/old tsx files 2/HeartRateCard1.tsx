import { useState, useEffect, useRef } from 'react';
import { Heart, Bluetooth, BluetoothConnected, Watch, Edit3 } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';
import { BluetoothDeviceScanner } from './BluetoothDeviceScanner';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';

export function HeartRateCard() {
  const { accessToken } = useAuth();
  const [heartRate, setHeartRate] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [chartData, setChartData] = useState<Array<{ id: number; value: number }>>([]);
  const [deviceName, setDeviceName] = useState<string>('');
  const [bluetoothDevice, setBluetoothDevice] = useState<BluetoothDevice | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isRealDevice, setIsRealDevice] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'demo' | 'real-simulated' | 'real-active' | 'manual'>('demo');
  const [isManualInput, setIsManualInput] = useState(false);
  const [manualHR, setManualHR] = useState('');
  const chartIdCounter = useRef(0);

  // Save heart rate to backend whenever it changes
  const saveHeartRate = async (hr: number) => {
    if (!accessToken) return;

    try {
      await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/heart-rate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            heartRate: hr,
            timestamp: new Date().toISOString()
          })
        }
      );
    } catch (error) {
      console.error('Failed to save heart rate:', error);
    }
  };

  // Simulate heart rate data when connected
  useEffect(() => {
    if (!isConnected || connectionStatus === 'real-active' || connectionStatus === 'manual') return;

    const interval = setInterval(() => {
      // Simulate realistic heart rate between 60-100 BPM
      const newRate = Math.floor(Math.random() * 20) + 70;
      setHeartRate(newRate);
      
      // Update chart data (keep last 20 points)
      setChartData(prev => {
        chartIdCounter.current += 1;
        const newPoint = { id: chartIdCounter.current, value: newRate };
        const updated = [...prev, newPoint];
        return updated.slice(-20);
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [isConnected, connectionStatus]);

  const handleDemoMode = () => {
    setDeviceName('Demo Smartwatch');
    setIsDemoMode(true);
    setIsRealDevice(false);
    setConnectionStatus('demo');
    setIsConnected(true);
  };

  const handleDeviceConnect = async (device: BluetoothDevice) => {
    setDeviceName(device.name || 'Unknown Device');
    setBluetoothDevice(device);
    setIsDemoMode(false);
    setIsRealDevice(true);
    
    try {
      // Connect to the device that was already selected by the user
      const server = await device.gatt?.connect();
      
      if (!server) {
        throw new Error('Failed to connect to GATT server');
      }

      console.log('Connected to GATT server, discovering services...');
      
      // Try to find heart rate data from multiple sources
      let hrCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
      let foundService = false;

      // Method 1: Try standard Bluetooth Heart Rate Service (0x180D)
      try {
        console.log('Trying standard heart rate service...');
        const service = await server.getPrimaryService('heart_rate');
        hrCharacteristic = await service.getCharacteristic('heart_rate_measurement');
        foundService = true;
        console.log('✓ Standard heart rate service found!');
      } catch (e) {
        console.log('Standard heart rate service not available');
      }

      // Method 2: Try Xiaomi custom services
      if (!hrCharacteristic) {
        const xiaomiServices = [
          '0000fee0-0000-1000-8000-00805f9b34fb',
          '0000fee1-0000-1000-8000-00805f9b34fb',
          '00003802-0000-1000-8000-00805f9b34fb', // Another Xiaomi service
        ];

        for (const serviceUuid of xiaomiServices) {
          try {
            console.log(`Trying Xiaomi service: ${serviceUuid}...`);
            const service = await server.getPrimaryService(serviceUuid);
            const characteristics = await service.getCharacteristics();
            
            console.log(`Found ${characteristics.length} characteristics in this service`);
            
            // Try each characteristic to find heart rate data
            for (const char of characteristics) {
              console.log(`Characteristic UUID: ${char.uuid}, properties:`, char.properties);
              
              // Look for notify/indicate characteristics (sensor data)
              if (char.properties.notify || char.properties.indicate) {
                hrCharacteristic = char;
                foundService = true;
                console.log('✓ Found notifiable characteristic:', char.uuid);
                break;
              }
            }
            
            if (foundService) break;
          } catch (e) {
            console.log(`Service ${serviceUuid} not available`);
          }
        }
      }

      // Method 3: Discover ALL services and try to find sensor data
      if (!hrCharacteristic) {
        try {
          console.log('Discovering all available services...');
          const services = await server.getPrimaryServices();
          console.log(`Found ${services.length} total services`);
          
          for (const service of services) {
            console.log(`Service: ${service.uuid}`);
            const characteristics = await service.getCharacteristics();
            
            for (const char of characteristics) {
              // Look for characteristics that might contain sensor data
              if ((char.properties.notify || char.properties.indicate) && !hrCharacteristic) {
                console.log(`Potential sensor characteristic: ${char.uuid}`);
                hrCharacteristic = char;
                foundService = true;
                break;
              }
            }
            
            if (foundService) break;
          }
        } catch (e) {
          console.log('Could not discover services:', e);
        }
      }

      // If we found a characteristic, start listening
      if (hrCharacteristic) {
        console.log('Starting notifications on characteristic:', hrCharacteristic.uuid);
        
        await hrCharacteristic.startNotifications();
        hrCharacteristic.addEventListener('characteristicvaluechanged', (event: any) => {
          const value = event.target.value;
          let hr: number | null = null;

          // Try different parsing methods
          // Method 1: Standard Heart Rate Measurement format
          if (value.byteLength >= 2) {
            const flags = value.getUint8(0);
            const hrFormat = flags & 0x01;
            
            if (hrFormat === 0) {
              // Heart rate is uint8
              hr = value.getUint8(1);
            } else {
              // Heart rate is uint16
              hr = value.getUint16(1, true);
            }
          }

          // Method 2: Try first byte
          if (!hr || hr === 0) {
            hr = value.getUint8(0);
          }

          // Method 3: Try second byte
          if (!hr || hr === 0 || hr > 250) {
            if (value.byteLength >= 2) {
              hr = value.getUint8(1);
            }
          }

          // Validate heart rate (should be between 30-250 BPM)
          if (hr && hr >= 30 && hr <= 250) {
            console.log('📊 Heart rate detected:', hr, 'BPM');
            setHeartRate(hr);
            setChartData(prev => {
              chartIdCounter.current += 1;
              const newPoint = { id: chartIdCounter.current, value: hr! };
              return [...prev, newPoint].slice(-20);
            });
            setConnectionStatus('real-active');
            saveHeartRate(hr);
          } else {
            console.log('Invalid heart rate value:', hr, '- Raw data:', new Uint8Array(value.buffer));
          }
        });
        
        setIsConnected(true);
        console.log('✓ Connected and listening for heart rate data');
        console.log('💡 Make sure the watch is worn on your wrist and sensors are active');
      } else {
        throw new Error('No compatible heart rate characteristic found');
      }
      
    } catch (error) {
      console.log('Could not read heart rate data:', error);
      console.log('Available device info:', {
        name: device.name,
        id: device.id,
      });
      // Connected to real device, but using simulated data
      // This is common for Xiaomi/Redmi watches with proprietary protocols
      setConnectionStatus('real-simulated');
      setIsConnected(true);
    }
  };

  const handleDisconnect = () => {
    if (bluetoothDevice?.gatt?.connected) {
      bluetoothDevice.gatt.disconnect();
    }
    setIsConnected(false);
    setDeviceName('');
    setBluetoothDevice(null);
    setHeartRate(null);
    setChartData([]);
    setIsDemoMode(false);
    setIsRealDevice(false);
    setConnectionStatus('demo');
  };

  const getStatusBadge = () => {
    if (connectionStatus === 'demo') {
      return {
        text: 'Demo',
        color: 'bg-muted text-muted-foreground'
      };
    } else if (connectionStatus === 'real-simulated') {
      return {
        text: 'Simulated Data',
        color: 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
      };
    } else if (connectionStatus === 'manual') {
      return {
        text: 'Manual Entry',
        color: 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
      };
    } else {
      return {
        text: 'Live Data',
        color: 'bg-green-500/20 text-green-700 dark:text-green-300'
      };
    }
  };

  const getConnectionInfo = () => {
    if (connectionStatus === 'demo') {
      return 'Demo Mode';
    } else if (connectionStatus === 'real-simulated') {
      return 'Connected • Using simulated data';
    } else if (connectionStatus === 'manual') {
      return 'Manual heart rate input';
    } else {
      return 'Connected • Live heart rate';
    }
  };

  const handleManualInput = () => {
    setIsManualInput(!isManualInput);
    if (!isManualInput) {
      setManualHR('');
    }
  };

  const handleManualHRChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setManualHR(e.target.value);
  };

  const handleManualHRSubmit = () => {
    const parsedHR = parseInt(manualHR, 10);
    if (!isNaN(parsedHR) && parsedHR >= 30 && parsedHR <= 250) {
      setHeartRate(parsedHR);
      setChartData(prev => {
        chartIdCounter.current += 1;
        const newPoint = { id: chartIdCounter.current, value: parsedHR };
        return [...prev, newPoint].slice(-20);
      });
      setConnectionStatus('manual');
      setIsConnected(true);
      setDeviceName('Manual Entry');
      setManualHR('');
      saveHeartRate(parsedHR);
    } else {
      alert('Please enter a valid heart rate between 30 and 250 BPM.');
    }
  };

  return (
    <>
      <div className="bg-card rounded-3xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-primary" />
            <h3>Heart Rate</h3>
          </div>
          {isConnected && (
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-1 rounded-full ${getStatusBadge().color}`}>
                {getStatusBadge().text}
              </span>
              <BluetoothConnected className="w-5 h-5 text-primary animate-pulse" />
            </div>
          )}
        </div>

        {!isConnected ? (
          <div className="text-center py-8">
            <div className="text-6xl font-light text-muted-foreground mb-2">--</div>
            <p className="text-sm text-muted-foreground mb-6">BPM</p>
            
            <button
              onClick={() => setIsScannerOpen(true)}
              className="w-full bg-primary text-primary-foreground py-3 px-6 rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
              <Bluetooth className="w-5 h-5" />
              Connect Smartwatch
            </button>
          </div>
        ) : (
          <div>
            {/* Device Info */}
            {deviceName && (
              <div className="flex items-center gap-3 mb-4 p-3 bg-primary/5 rounded-xl">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Watch className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{deviceName}</p>
                  <p className="text-xs text-muted-foreground">
                    {getConnectionInfo()}
                  </p>
                </div>
              </div>
            )}

            {/* Proprietary Protocol Info for Real Device with Simulated Data */}
            {connectionStatus === 'real-simulated' && (
              <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  <strong>ℹ️ Connected to real device!</strong> Your watch uses a proprietary protocol. 
                  Data is simulated because standard Bluetooth Heart Rate Profile is not supported.
                </p>
              </div>
            )}

            <div className="text-center mb-4">
              <div className="text-6xl font-light text-primary mb-2">
                {heartRate || '--'}
              </div>
              <p className="text-sm text-muted-foreground">BPM</p>
            </div>

            {chartData.length > 0 && (
              <div className="h-24 -mx-2 mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <YAxis domain={[50, 120]} hide />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#6495ED"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <button
              onClick={handleDisconnect}
              className="w-full bg-muted text-muted-foreground py-2 px-4 rounded-lg text-sm hover:bg-muted/80 transition-colors"
            >
              Disconnect
            </button>
          </div>
        )}

        {/* Manual Input Section */}
        {isManualInput && (
          <div className="mt-4">
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-primary" />
              <h4>Manual Heart Rate Input</h4>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <input
                type="text"
                value={manualHR}
                onChange={handleManualHRChange}
                className="w-20 px-2 py-1 border border-gray-300 rounded"
                placeholder="BPM"
              />
              <button
                onClick={handleManualHRSubmit}
                className="bg-primary text-primary-foreground py-1 px-3 rounded"
              >
                Submit
              </button>
            </div>
          </div>
        )}

        <button
          onClick={handleManualInput}
          className="w-full bg-muted text-muted-foreground py-2 px-4 rounded-lg text-sm hover:bg-muted/80 transition-colors mt-4"
        >
          {isManualInput ? 'Cancel Manual Input' : 'Enter Heart Rate Manually'}
        </button>
      </div>

      <BluetoothDeviceScanner
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onDeviceConnect={handleDeviceConnect}
        onDemoMode={handleDemoMode}
      />
    </>
  );
}