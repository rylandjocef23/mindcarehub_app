import { useState, useEffect, useRef } from 'react';
import { Heart, Bluetooth, BluetoothConnected, Watch, Activity, Cloud, Loader2 } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';
import { BluetoothDeviceScanner } from './BluetoothDeviceScanner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { getFirestore, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { projectId } from '/utils/supabase/info';

export function HeartRateCard() {
  const { user, accessToken, googleAccessToken, connectGoogleFit } = useAuth();
  const [heartRate, setHeartRate] = useState<number | null>(() => {
    const currentDay = localStorage.getItem('mindcare_current_day');
    const todayStr = new Date().toDateString();
    if (currentDay !== todayStr) {
      return null;
    }
    const saved = localStorage.getItem('mindcare_today_hr');
    return saved && saved !== '0' ? parseInt(saved, 10) : null;
  });
  const [isConnected, setIsConnected] = useState(() => !!localStorage.getItem('connected_device'));
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [chartData, setChartData] = useState<Array<{ id: number; value: number }>>([]);
  const [deviceName, setDeviceName] = useState<string>(() => localStorage.getItem('connected_device') || '');
  const [bluetoothDevice, setBluetoothDevice] = useState<BluetoothDevice | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isRealDevice, setIsRealDevice] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'demo' | 'real-error' | 'real-active' | 'manual'>(() => {
    return localStorage.getItem('connected_device') ? 'real-error' : 'demo';
  });
  const [showBpmDialog, setShowBpmDialog] = useState(false);
  const [bpmInput, setBpmInput] = useState('');
  const chartIdCounter = useRef(0);
  const [isSyncingGoogle, setIsSyncingGoogle] = useState(false);

  const [hrSource, setHrSource] = useState<'bluetooth' | 'google_fit' | 'manual' | null>(() => {
    const currentDay = localStorage.getItem('mindcare_current_day');
    const todayStr = new Date().toDateString();
    if (currentDay !== todayStr) {
      return null;
    }
    return localStorage.getItem('mindcare_hr_source') as any || null;
  });

  const [googleFitSyncTime, setGoogleFitSyncTime] = useState<number | null>(() => {
    const currentDay = localStorage.getItem('mindcare_current_day');
    const todayStr = new Date().toDateString();
    if (currentDay !== todayStr) {
      return null;
    }
    const saved = localStorage.getItem('mindcare_google_fit_time');
    return saved ? parseInt(saved, 10) : null;
  });

  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  const getGoogleFitTimeText = () => {
    if (!googleFitSyncTime) return 'Synced recently';
    const minsAgo = Math.floor((new Date().getTime() - googleFitSyncTime) / 60000);
    if (minsAgo < 0) return 'Imported just now';
    if (minsAgo <= 2) return 'Imported just now';
    if (minsAgo < 60) return `Last import: ${minsAgo} mins ago`;
    return `Last import: ${Math.floor(minsAgo / 60)} hrs ago`;
  };

  // Save heart rate to backend whenever it changes
  const saveHeartRate = async (hr: number, source: 'bluetooth' | 'google_fit' | 'manual' = 'manual') => {
    if (!user) return;

    try {
      const db = getFirestore();
      // Save the latest heart rate to the user's Firebase document
      await setDoc(doc(db, 'users', user.id), {
        latestHeartRate: hr,
        lastHrSync: new Date().toISOString(),
        hrSource: source
      }, { merge: true });
      
      // Also push heart rate updates to Supabase backend activity log
      if (accessToken) {
        fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/activity`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            heartRate: hr,
            date: new Date().toISOString()
          })
        }).catch(console.error);
      }
    } catch (error) {
      console.error('Failed to save heart rate:', error);
    }
  };

  // Restore heart rate from Cloud if available and missing locally
  useEffect(() => {
    const restoreCloudData = async () => {
      if (!user || heartRate !== null) return;
      
      try {
        const db = getFirestore();
        const userDoc = await getDoc(doc(db, 'users', user.id));
        
        if (userDoc.exists()) {
          const data = userDoc.data();
          if (data.latestHeartRate && data.lastHrSync) {
            const syncDate = new Date(data.lastHrSync).toDateString();
            const today = new Date().toDateString();
            
            // If they have a reading synced today, restore it to this device
            if (syncDate === today) {
              setHeartRate(data.latestHeartRate);
              localStorage.setItem('mindcare_today_hr', data.latestHeartRate.toString());
              localStorage.setItem('mindcare_current_day', today);
              
              if (data.hrSource) {
                setHrSource(data.hrSource);
                localStorage.setItem('mindcare_hr_source', data.hrSource);
              }
              
              setConnectionStatus('manual'); // Show as a static pulled value until a device is connected
            }
          }
        }
      } catch (error) {
        console.error("Failed to restore cloud heart rate:", error);
      }
    };
    
    restoreCloudData();
  }, [user, heartRate]);

  // Simulate heart rate data when connected
  useEffect(() => {
    // STRICT ENFORCEMENT: Only generate fake data if explicitly in "Demo Mode"
    if (!isConnected || connectionStatus !== 'demo') return;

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
    localStorage.setItem('connected_device', device.name || 'Smartwatch');
    setBluetoothDevice(device);
    setIsDemoMode(false);
    setIsRealDevice(true);
    setConnectionStatus('real-active');
    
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
          saveHeartRate(hr, 'bluetooth');
            localStorage.setItem('mindcare_today_hr', hr.toString());
            localStorage.setItem('mindcare_hr_timestamp', new Date().getTime().toString());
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
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log('Could not read heart rate data:', error);
      console.log('Available device info:', {
        name: device.name,
        id: device.id,
      });
      // Connected to a real device, but the device is blocking data reads due to proprietary encryption
      toast.error(errorMessage || 'Device uses an unsupported proprietary protocol.');
      setConnectionStatus('real-error');
      setIsConnected(true);
    }
  };

  const handleDisconnect = () => {
    if (bluetoothDevice?.gatt?.connected) {
      bluetoothDevice.gatt.disconnect();
    }
    localStorage.removeItem('connected_device');
    setIsConnected(false);
    setDeviceName('');
    setBluetoothDevice(null);
    
    // Only save to local storage if it was a successful real reading or manual entry
    if (heartRate && connectionStatus !== 'demo' && connectionStatus !== 'real-error') {
      localStorage.setItem('mindcare_today_hr', heartRate.toString());
      setHrSource('bluetooth');
      localStorage.setItem('mindcare_hr_source', 'bluetooth');
      localStorage.setItem('mindcare_hr_timestamp', new Date().getTime().toString());
    }
    
    // Revert the display back to the actual saved account data (or clear it)
    const saved = localStorage.getItem('mindcare_today_hr');
    setHeartRate(saved && saved !== '0' ? parseInt(saved, 10) : null);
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
    } else if (connectionStatus === 'real-error') {
      return {
        text: 'Read Error',
        color: 'bg-red-500/20 text-red-700 dark:text-red-300'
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
    } else if (connectionStatus === 'real-error') {
      return 'Connected • Data Blocked by Device';
    } else if (connectionStatus === 'manual') {
      return 'Manual heart rate input';
    } else {
      return 'Connected • Live heart rate';
    }
  };

  const handleManualBpmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const bpm = parseInt(bpmInput);
    if (bpm >= 30 && bpm <= 250) {
      localStorage.setItem('mindcare_today_hr', bpm.toString());
      setHeartRate(bpm);
      setChartData([]); // Do not show a chart for manual entry
      setHrSource('manual');
      localStorage.setItem('mindcare_hr_source', 'manual');
      localStorage.setItem('mindcare_hr_timestamp', new Date().getTime().toString());
      setShowBpmDialog(false);
      setBpmInput('');
      toast.success('Smartwatch BPM synced successfully!');
      saveHeartRate(bpm, 'manual');
    } else {
      toast.error('Please enter a valid heart rate between 30 and 250 BPM.');
    }
  };

  const handleGoogleFitSync = async (isAutoSync = false) => {
    let token = localStorage.getItem('googleAccessToken');
    
    if (!token) {
      if (isAutoSync) return; // Do not trigger popups automatically
      try {
        toast.info('Connecting to Google Fit...');
        await connectGoogleFit();
        token = localStorage.getItem('googleAccessToken');
        if (!token) {
          toast.error('Could not get access token. Try signing out and back in.');
          return;
        }
      } catch (error: any) {
        toast.error(error.message || 'Google Sign-In canceled or failed.');
        return; // Error is handled by AuthContext
      }
    }

    setIsSyncingGoogle(true);
    try {
      const now = new Date().getTime();
      // Add 2 hours to endTime to catch smartwatch clock skew (watches often log slightly into the future)
      const endTimeMillis = now + (2 * 60 * 60 * 1000); 
      let startTimeMillis = now - (12 * 60 * 60 * 1000); // Search last 12 hours first for extreme 1-minute precision

      let response = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          "aggregateBy": [{ "dataTypeName": "com.google.heart_rate.bpm" }],
          "bucketByTime": { "durationMillis": 60000 }, // 1-minute buckets guarantees exact current reading without averaging
          "startTimeMillis": startTimeMillis,
          "endTimeMillis": endTimeMillis
        })
      });

      if (!response.ok) {
        let errorDetail = 'Unknown Error';
        try {
          const errJson = await response.json();
          errorDetail = errJson.error?.message || response.statusText;
        } catch (e) {
          errorDetail = response.statusText;
        }

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('googleAccessToken');
          if (isAutoSync) return;
          throw new Error(`Google Session Expired (${errorDetail}). Please go to Profile -> Sign Out, then sign back in.`);
        }
        if (isAutoSync) return;
        throw new Error(`Google Fit API Error: ${errorDetail}`);
      }

      let data = await response.json();
      let latestBpm = null;
      let latestTime = null;
      let historyList: number[] = [];

      const parseData = (apiData: any) => {
        let pBpm = null;
        let pTime = null;
        let pHistMap = new Map<number, number>();
        if (apiData.bucket) {
           for (let i = 0; i < apiData.bucket.length; i++) {
               const bucket = apiData.bucket[i];
               if (bucket.dataset) {
                   for (const ds of bucket.dataset) {
                       if (ds.point && ds.point.length > 0) {
                           for (let j = 0; j < ds.point.length; j++) {
                               const point = ds.point[j];
                               if (point.value && point.value.length > 0) {
                                   const valObj = point.value[0];
                                   const val = valObj.fpVal !== undefined ? valObj.fpVal : valObj.intVal;
                                   if (val && val > 0) { 
                                       const bpm = Math.round(val);
                                       const pointTime = point.endTimeNanos ? Number(point.endTimeNanos) / 1000000 : Number(bucket.endTimeMillis);
                                       pHistMap.set(pointTime, bpm);
                                       if (!pTime || pointTime > pTime) {
                                           pTime = pointTime;
                                           pBpm = bpm;
                                       }
                                   }
                               }
                           }
                       }
                   }
               }
           }
        }
        // Sort the history by time so the chart goes left-to-right chronologically
        const sortedTimes = Array.from(pHistMap.keys()).sort((a, b) => a - b);
        const pHist = sortedTimes.map(t => pHistMap.get(t)!);
        return { pBpm, pTime, pHist };
      };

      let parsed = parseData(data);
      latestBpm = parsed.pBpm;
      latestTime = parsed.pTime;
      historyList = parsed.pHist;

      // Fallback: If no data found in the last 12 hours, do a wider 7-day search with 15-minute buckets
      if (!latestBpm) {
        startTimeMillis = now - (7 * 24 * 60 * 60 * 1000);
        response = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            "aggregateBy": [{ "dataTypeName": "com.google.heart_rate.bpm" }],
            "bucketByTime": { "durationMillis": 900000 }, // 15-minute buckets fits inside the 1000 limit for 7 days
            "startTimeMillis": startTimeMillis,
            "endTimeMillis": endTimeMillis
          })
        });
        if (response.ok) {
          data = await response.json();
          parsed = parseData(data);
          latestBpm = parsed.pBpm;
          latestTime = parsed.pTime;
          historyList = parsed.pHist;
        }
      }

      if (latestBpm) {
        const hasLocalHr = !!localStorage.getItem('mindcare_today_hr');
        const localTimestamp = parseInt(localStorage.getItem('mindcare_hr_timestamp') || '0', 10);
        
        // If we have a local reading that is newer than Google Fit's data, don't overwrite it
        if (hasLocalHr && (!latestTime || latestTime < localTimestamp)) {
          if (!isAutoSync) {
             toast.info('Google Fit data is older than your current reading.');
          }
          return;
        }

        setHeartRate(latestBpm);
        localStorage.setItem('mindcare_today_hr', latestBpm.toString());
        localStorage.setItem('mindcare_hr_timestamp', (latestTime || now).toString());
        setChartData([]); // Do not show a chart for Google Fit imports
        
        setHrSource('google_fit');
        localStorage.setItem('mindcare_hr_source', 'google_fit');
        if (latestTime) {
          setGoogleFitSyncTime(latestTime);
          localStorage.setItem('mindcare_google_fit_time', latestTime.toString());
        }
        
        if (!isAutoSync) {
            let timeMsg = '';
            if (latestTime) {
                const minsAgo = Math.floor((now - latestTime) / 60000);
                if (minsAgo < 0) timeMsg = ' (Just now)'; // Accounts for clock skew into the future
                else if (minsAgo <= 2) timeMsg = ' (Just now)';
                else if (minsAgo < 60) timeMsg = ` (${minsAgo} mins ago)`;
                else timeMsg = ` (${Math.floor(minsAgo/60)} hrs ago)`;
            }
            toast.success(`Successfully synced with Google Fit!${timeMsg}`);
        }
        
        saveHeartRate(latestBpm, 'google_fit');
        setConnectionStatus('manual'); // Show it as a static pulled value
      } else {
        if (!isAutoSync) toast.info('No recent heart rate data found in Google Fit. Make sure your watch has synced to the cloud.');
        console.log('Google Fit API Data Payload:', data);
      }
    } catch (error) {
      if (!isAutoSync) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('Google Fit Sync Error:', error);
        toast.error(errorMessage || 'Error syncing with Google Fit');
      }
    } finally {
      setIsSyncingGoogle(false);
    }
  };

  // Auto-sync with Google Fit on component mount if token exists
  useEffect(() => {
    const token = localStorage.getItem('googleAccessToken');
    const isAutoSyncEnabled = localStorage.getItem('mindcare_google_fit_autosync') === 'true';
    if (token && isAutoSyncEnabled) {
      handleGoogleFitSync(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

        {!isConnected && !heartRate ? (
          <div className="text-center py-8">
            <div className="text-6xl font-light text-muted-foreground mb-2">--</div>
            <p className="text-sm text-muted-foreground mb-6">BPM</p>
            
            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <button
                disabled
                onClick={() => setIsScannerOpen(true)}
                className="flex-1 bg-primary text-primary-foreground py-3 px-4 rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                title="Coming in a future update"
              >
                <Bluetooth className="w-5 h-5" />
                Connect Watch (Phone Only)
              </button>
              <button
                onClick={() => setShowBpmDialog(true)}
                className="flex-1 bg-muted/30 border border-border py-3 px-4 rounded-xl hover:bg-muted/50 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
              >
                <Activity className="w-5 h-5 text-red-500" />
                Submit BPM
              </button>
            </div>
            {/* Google Fit Button (Disconnected State) */}
            <button
              onClick={() => handleGoogleFitSync(false)}
              disabled={isSyncingGoogle}
              className="w-full mt-3 bg-[#4285F4]/10 text-[#4285F4] border border-[#4285F4]/20 py-3 px-4 rounded-xl hover:bg-[#4285F4]/20 transition-colors flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50"
            >
              {isSyncingGoogle ? <Loader2 className="w-5 h-5 animate-spin" /> : <Cloud className="w-5 h-5" />}
              {isSyncingGoogle ? 'Syncing with Google...' : 'Import from Google Fit'}
            </button>
          </div>
        ) : (
          <div>
            {/* Device Info */}
            {isConnected && deviceName ? (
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
            ) : (!isConnected && heartRate && hrSource === 'google_fit') ? (
              <div className="flex items-center gap-3 mb-4 p-3 bg-[#4285F4]/5 border border-[#4285F4]/20 rounded-xl">
                <div className="w-10 h-10 rounded-lg bg-[#4285F4]/10 flex items-center justify-center">
                  <Cloud className="w-5 h-5 text-[#4285F4]" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-[#4285F4] dark:text-[#8ab4f8]">Google Fit</p>
                  <p className="text-xs text-[#4285F4]/80 dark:text-[#8ab4f8]/80">
                    {getGoogleFitTimeText()}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Proprietary Protocol Error Banner */}
            {isConnected && connectionStatus === 'real-error' && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                <p className="text-xs text-red-800 dark:text-red-200 leading-relaxed">
                  <strong>⚠️ Data Encrypted by Watch.</strong> We successfully paired with your watch, but Redmi devices block third-party apps from reading sensors directly. Please use the <strong>"Submit BPM"</strong> button to sync manually.
                </p>
              </div>
            )}

            {!isConnected && heartRate && hrSource !== 'google_fit' && (
              <div className="flex items-center justify-center mb-4 mt-2">
                <span className="text-xs px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 border border-blue-500/20 font-medium">
                  Last Synced BPM
                </span>
              </div>
            )}

            <div className="text-center mb-4">
              <div className="text-6xl font-light text-primary mb-2">
                {heartRate || '--'}
              </div>
              <p className="text-sm text-muted-foreground">BPM</p>
            </div>

            {chartData.length > 1 && isConnected && (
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
                      activeDot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 w-full">
              {isConnected ? (
                <button
                  onClick={handleDisconnect}
                  className="flex-1 bg-muted text-muted-foreground py-2 px-4 rounded-xl text-sm hover:bg-muted/80 transition-colors font-medium"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  disabled
                  onClick={() => setIsScannerOpen(true)}
                  className="flex-1 bg-primary/10 text-primary py-2 px-4 rounded-xl text-sm hover:bg-primary/20 transition-colors flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Coming in a future update"
                >
                  <Bluetooth className="w-4 h-4" />
                  Connect Watch (Phone Only)
                </button>
              )}
              <button
                onClick={() => setShowBpmDialog(true)}
                className="flex-1 bg-muted/30 border border-border py-2 px-4 rounded-xl hover:bg-muted/50 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
              >
                <Activity className="w-4 h-4 text-red-500" />
                Submit BPM
              </button>
            </div>
            {/* Google Fit Button (Connected State) */}
            <button
              onClick={() => handleGoogleFitSync(false)}
              disabled={isSyncingGoogle}
              className="w-full mt-3 bg-[#4285F4]/10 text-[#4285F4] border border-[#4285F4]/20 py-2 px-4 rounded-xl hover:bg-[#4285F4]/20 transition-colors flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50"
            >
              {isSyncingGoogle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
              {isSyncingGoogle ? 'Syncing with Google...' : 'Import from Google Fit'}
            </button>
          </div>
        )}

      </div>

      <BluetoothDeviceScanner
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onDeviceConnect={handleDeviceConnect}
        onDemoMode={handleDemoMode}
      />

      {/* Manual BPM Dialog */}
      <Dialog open={showBpmDialog} onOpenChange={setShowBpmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Manual BPM Sync</DialogTitle>
            <DialogDescription>Enter your current heartbeats from your smartwatch or measure it manually.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleManualBpmSubmit} className="space-y-4 py-4">
            <div className="bg-blue-500/10 border border-blue-500/20 p-3 rounded-xl mb-2">
              <p className="text-xs font-medium text-blue-800 dark:text-blue-300 mb-1">How to measure manually:</p>
              <p className="text-xs text-blue-700/80 dark:text-blue-200/80 leading-relaxed">
                Place two fingers on the inside of your wrist or neck. Count the pulses you feel for <strong>15 seconds</strong>, then multiply that number by <strong>4</strong> to get your total BPM.
              </p>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Beats Per Minute (BPM)</label>
              <input
                type="number"
                value={bpmInput}
                onChange={(e) => setBpmInput(e.target.value)}
                placeholder="e.g. 72"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={!bpmInput}
              className="w-full bg-primary text-primary-foreground py-3 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 font-medium"
            >
              Sync Heart Rate
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}