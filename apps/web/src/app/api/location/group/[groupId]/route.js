import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function GET(request, { params }) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { groupId } = params;

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Verify user is member of the group
    const membership = await sql`
      SELECT id FROM group_members 
      WHERE group_id = ${groupId} AND user_id = ${userId}
    `;

    if (membership.length === 0) {
      return Response.json({ error: 'You are not a member of this group' }, { status: 403 });
    }

    // Get active location shares for the group
    const shares = await sql`
      SELECT 
        ls.id, ls.user_id, ls.duration_minutes, ls.started_at, ls.expires_at,
        ls.last_location, ls.battery_level, ls.updated_at,
        u.name as user_name, u.email as user_email
      FROM location_shares ls
      JOIN users u ON ls.user_id = u.id
      WHERE ls.group_id = ${groupId} 
        AND ls.is_active = true 
        AND (ls.expires_at IS NULL OR ls.expires_at > CURRENT_TIMESTAMP)
      ORDER BY ls.updated_at DESC
    `;

    return Response.json(shares);
  } catch (error) {
    console.error('Error fetching group locations:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}