import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Create Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-f6d2364a/health", (c) => {
  return c.json({ status: "ok" });
});

// ============ AUTH ENDPOINTS ============

// Sign up with email/password
app.post("/make-server-f6d2364a/auth/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();
    
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.error('Signup error:', error);
      return c.json({ error: error.message }, 400);
    }

    return c.json({ user: data.user });
  } catch (error) {
    console.error('Signup error:', error);
    return c.json({ error: 'Signup failed' }, 500);
  }
});

// Get current session
app.get("/make-server-f6d2364a/auth/session", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    if (!accessToken) {
      return c.json({ session: null });
    }

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ session: null });
    }

    return c.json({ 
      session: { 
        user: {
          id: user.id,
          email: user.email,
          user_metadata: user.user_metadata
        }
      } 
    });
  } catch (error) {
    console.error('Session check error:', error);
    return c.json({ session: null });
  }
});

// ============ DATA ENDPOINTS ============

// Get user profile with stats
app.get("/make-server-f6d2364a/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    // Get user stats from KV store
    const streak = await kv.get(`user:${user.id}:streak`) || 12;
    const avgScore = await kv.get(`user:${user.id}:avgScore`) || 8.2;
    const totalCheckIns = await kv.get(`user:${user.id}:totalCheckIns`) || 94;

    return c.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.name || 'User'
      },
      stats: {
        streak,
        avgScore,
        totalCheckIns
      }
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    return c.json({ error: 'Failed to fetch profile' }, 500);
  }
});

// Save heart rate reading
app.post("/make-server-f6d2364a/heart-rate", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const { heartRate, timestamp } = await c.req.json();
    
    // Store heart rate with timestamp
    const key = `user:${user.id}:hr:${timestamp}`;
    await kv.set(key, { heartRate, timestamp });

    return c.json({ success: true });
  } catch (error) {
    console.error('Heart rate save error:', error);
    return c.json({ error: 'Failed to save heart rate' }, 500);
  }
});

// Get heart rate history
app.get("/make-server-f6d2364a/heart-rate/history", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const days = parseInt(c.req.query('days') || '7');
    
    // Get heart rate data from KV store
    const prefix = `user:${user.id}:hr:`;
    const hrData = await kv.getByPrefix(prefix);

    // Calculate daily averages
    const dailyAverages: { [key: string]: { total: number, count: number } } = {};
    
    hrData.forEach((item: any) => {
      const date = new Date(item.timestamp).toLocaleDateString();
      if (!dailyAverages[date]) {
        dailyAverages[date] = { total: 0, count: 0 };
      }
      dailyAverages[date].total += item.heartRate;
      dailyAverages[date].count += 1;
    });

    const result = Object.entries(dailyAverages).map(([date, data]) => ({
      date,
      avgHeartRate: Math.round(data.total / data.count)
    })).slice(-days);

    return c.json({ data: result });
  } catch (error) {
    console.error('Heart rate history fetch error:', error);
    return c.json({ error: 'Failed to fetch history' }, 500);
  }
});

// Save mood check-in
app.post("/make-server-f6d2364a/mood", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const { mood, wellnessScore, timestamp } = await c.req.json();
    
    const key = `user:${user.id}:mood:${timestamp}`;
    await kv.set(key, { mood, wellnessScore, timestamp });

    return c.json({ success: true });
  } catch (error) {
    console.error('Mood save error:', error);
    return c.json({ error: 'Failed to save mood' }, 500);
  }
});

// Get mood history
app.get("/make-server-f6d2364a/mood/history", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const days = parseInt(c.req.query('days') || '7');
    
    const prefix = `user:${user.id}:mood:`;
    const moodData = await kv.getByPrefix(prefix);

    const result = moodData.slice(-days);

    return c.json({ data: result });
  } catch (error) {
    console.error('Mood history fetch error:', error);
    return c.json({ error: 'Failed to fetch mood history' }, 500);
  }
});

// Get activity summary
app.get("/make-server-f6d2364a/activity/summary", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const days = parseInt(c.req.query('days') || '7');
    
    // Get mood and heart rate data
    const moodPrefix = `user:${user.id}:mood:`;
    const hrPrefix = `user:${user.id}:hr:`;
    
    const [moodData, hrData] = await Promise.all([
      kv.getByPrefix(moodPrefix),
      kv.getByPrefix(hrPrefix)
    ]);

    // Organize by day
    const dailyData: { [key: string]: any } = {};
    const now = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateKey = date.toLocaleDateString();
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
      
      dailyData[dateKey] = {
        day: dayName,
        wellness: 0,
        heartRate: 0,
        mood: '',
        hasData: false
      };
    }

    // Process mood data
    moodData.forEach((item: any) => {
      const dateKey = new Date(item.timestamp).toLocaleDateString();
      if (dailyData[dateKey]) {
        dailyData[dateKey].wellness = item.wellnessScore || 0;
        dailyData[dateKey].mood = item.mood || '';
        dailyData[dateKey].hasData = true;
      }
    });

    // Process heart rate data
    const hrByDay: { [key: string]: number[] } = {};
    hrData.forEach((item: any) => {
      const dateKey = new Date(item.timestamp).toLocaleDateString();
      if (!hrByDay[dateKey]) hrByDay[dateKey] = [];
      hrByDay[dateKey].push(item.heartRate);
    });

    Object.entries(hrByDay).forEach(([dateKey, hrs]) => {
      if (dailyData[dateKey]) {
        const avg = hrs.reduce((a, b) => a + b, 0) / hrs.length;
        dailyData[dateKey].heartRate = Math.round(avg);
        dailyData[dateKey].hasData = true;
      }
    });

    const result = Object.values(dailyData);

    return c.json({ data: result });
  } catch (error) {
    console.error('Activity summary fetch error:', error);
    return c.json({ error: 'Failed to fetch activity summary' }, 500);
  }
});

// ============ ADMIN ENDPOINTS ============

// Get all pending admin approvals
app.get("/make-server-f6d2364a/admin/pending", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) return c.json({ error: 'Unauthorized' }, 401);

    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
    
    // Security Check: Only allow system owner
    if (authError || !user || user.email?.toLowerCase() !== '202411435@gordoncollege.edu.ph') {
      return c.json({ error: 'Unauthorized access' }, 403);
    }

    // Fetch all users using the admin API
    const { data: usersData, error: listError } = await supabase.auth.admin.listUsers({
      perPage: 1000, // Fetch up to 1000 users to avoid pagination issues
    });
    if (listError) throw listError;

    // Filter to only include users with the "(Pending Admin)" tag in their name
    const pendingUsers = usersData.users
      .filter(u => u.user_metadata?.name?.includes('(Pending Admin)'))
      .map(u => ({
        id: u.id,
        name: u.user_metadata?.name || 'Unknown',
        email: u.email || 'No Email',
        requestDate: new Date(u.created_at).toLocaleDateString()
      }));

    return c.json({ users: pendingUsers });
  } catch (error) {
    console.error('Fetch pending admins error:', error);
    return c.json({ error: 'Failed to fetch pending administrators' }, 500);
  }
});

// Approve a pending admin
app.post("/make-server-f6d2364a/admin/approve", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
    
    if (authError || !user || user.email?.toLowerCase() !== '202411435@gordoncollege.edu.ph') {
      return c.json({ error: 'Unauthorized access' }, 403);
    }

    const { userId } = await c.req.json();

    // 1. Get the user to read their current name
    const { data: userToApprove, error: fetchError } = await supabase.auth.admin.getUserById(userId);
    if (fetchError || !userToApprove.user) throw new Error('User not found');

    // 2. Remove the (Pending Admin) tag and add (Admin)
    const currentName = userToApprove.user.user_metadata?.name || '';
    const newName = currentName.replace('(Pending Admin)', '').trim() + ' (Admin)';

    // 3. Update the user
    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { ...userToApprove.user.user_metadata, name: newName }
    });
    if (updateError) throw updateError;

    return c.json({ success: true });
  } catch (error) {
    console.error('Approve admin error:', error);
    return c.json({ error: 'Failed to approve administrator' }, 500);
  }
});

// Reject a pending admin
app.post("/make-server-f6d2364a/admin/reject", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
    
    if (authError || !user || user.email?.toLowerCase() !== '202411435@gordoncollege.edu.ph') {
      return c.json({ error: 'Unauthorized access' }, 403);
    }

    const { userId } = await c.req.json();
    
    // Delete the user account
    const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
    if (deleteError) throw deleteError;

    return c.json({ success: true });
  } catch (error) {
    console.error('Reject admin error:', error);
    return c.json({ error: 'Failed to reject administrator' }, 500);
  }
});

Deno.serve(app.fetch);