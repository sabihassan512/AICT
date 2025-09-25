import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { group_id, duration_minutes, latitude, longitude, accuracy, battery_level } = body;

    if (!group_id || latitude === undefined || longitude === undefined) {
      return Response.json({ error: 'Group ID and location are required' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Verify user is member of the group
    const membership = await sql`
      SELECT id FROM group_members 
      WHERE group_id = ${group_id} AND user_id = ${userId}
    `;

    if (membership.length === 0) {
      return Response.json({ error: 'You are not a member of this group' }, { status: 403 });
    }

    // Calculate expiry time if duration is provided
    let expiresAt = null;
    if (duration_minutes) {
      const now = new Date();
      expiresAt = new Date(now.getTime() + duration_minutes * 60 * 1000);
    }

    // Stop any existing active shares for this user in this group
    await sql`
      UPDATE location_shares 
      SET is_active = false 
      WHERE user_id = ${userId} AND group_id = ${group_id} AND is_active = true
    `;

    // Create new location share
    const locationData = {
      lat: latitude,
      lng: longitude,
      accuracy: accuracy || null,
      timestamp: new Date().toISOString()
    };

    const shares = await sql`
      INSERT INTO location_shares (
        user_id, group_id, duration_minutes, expires_at, 
        last_location, battery_level, is_active
      )
      VALUES (
        ${userId}, ${group_id}, ${duration_minutes}, ${expiresAt}, 
        ${JSON.stringify(locationData)}, ${battery_level}, true
      )
      RETURNING id, user_id, group_id, duration_minutes, started_at, expires_at, is_active
    `;

    return Response.json(shares[0]);
  } catch (error) {
    console.error('Error starting location share:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { share_id, latitude, longitude, accuracy, battery_level } = body;

    if (!share_id || latitude === undefined || longitude === undefined) {
      return Response.json({ error: 'Share ID and location are required' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Update location for the share
    const locationData = {
      lat: latitude,
      lng: longitude,
      accuracy: accuracy || null,
      timestamp: new Date().toISOString()
    };

    const shares = await sql`
      UPDATE location_shares 
      SET 
        last_location = ${JSON.stringify(locationData)},
        battery_level = COALESCE(${battery_level}, battery_level),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${share_id} AND user_id = ${userId} AND is_active = true
      RETURNING id, user_id, group_id, last_location, battery_level, updated_at
    `;

    if (shares.length === 0) {
      return Response.json({ error: 'Active location share not found' }, { status: 404 });
    }

    // Save to location history if enabled
    const userSettings = await sql`
      SELECT location_history_enabled FROM users WHERE id = ${userId}
    `;

    if (userSettings.length > 0 && userSettings[0].location_history_enabled) {
      await sql`
        INSERT INTO location_history (
          user_id, latitude, longitude, accuracy, timestamp
        )
        VALUES (
          ${userId}, ${latitude}, ${longitude}, ${accuracy}, CURRENT_TIMESTAMP
        )
      `;
    }

    return Response.json(shares[0]);
  } catch (error) {
    console.error('Error updating location:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const shareId = url.searchParams.get('share_id');

    if (!shareId) {
      return Response.json({ error: 'Share ID is required' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Stop location sharing
    const shares = await sql`
      UPDATE location_shares 
      SET is_active = false 
      WHERE id = ${shareId} AND user_id = ${userId}
      RETURNING id
    `;

    if (shares.length === 0) {
      return Response.json({ error: 'Location share not found' }, { status: 404 });
    }

    return Response.json({ message: 'Location sharing stopped' });
  } catch (error) {
    console.error('Error stopping location share:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}