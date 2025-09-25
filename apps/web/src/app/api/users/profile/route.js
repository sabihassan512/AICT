import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const users = await sql`
      SELECT id, email, name, phone, profile_image_url, emergency_contacts, location_history_enabled, created_at
      FROM users 
      WHERE email = ${session.user.email}
    `;

    if (users.length === 0) {
      // Create user if doesn't exist
      const newUsers = await sql`
        INSERT INTO users (email, name, emergency_contacts, location_history_enabled)
        VALUES (${session.user.email}, ${session.user.name || ''}, '[]', false)
        RETURNING id, email, name, phone, profile_image_url, emergency_contacts, location_history_enabled, created_at
      `;
      return Response.json(newUsers[0]);
    }

    return Response.json(users[0]);
  } catch (error) {
    console.error('Error fetching user profile:', error);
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
    const { name, phone, emergency_contacts, location_history_enabled } = body;

    const users = await sql`
      UPDATE users 
      SET 
        name = COALESCE(${name}, name),
        phone = COALESCE(${phone}, phone),
        emergency_contacts = COALESCE(${JSON.stringify(emergency_contacts)}, emergency_contacts),
        location_history_enabled = COALESCE(${location_history_enabled}, location_history_enabled),
        updated_at = CURRENT_TIMESTAMP
      WHERE email = ${session.user.email}
      RETURNING id, email, name, phone, profile_image_url, emergency_contacts, location_history_enabled, created_at
    `;

    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    return Response.json(users[0]);
  } catch (error) {
    console.error('Error updating user profile:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}