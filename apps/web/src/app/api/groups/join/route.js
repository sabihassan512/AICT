import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { invite_code } = body;

    if (!invite_code) {
      return Response.json({ error: 'Invite code is required' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Find group by invite code
    const groups = await sql`
      SELECT id, name, description, created_by 
      FROM groups 
      WHERE invite_code = ${invite_code.toUpperCase()}
    `;

    if (groups.length === 0) {
      return Response.json({ error: 'Invalid invite code' }, { status: 404 });
    }

    const group = groups[0];

    // Check if user is already a member
    const existingMembership = await sql`
      SELECT id FROM group_members 
      WHERE group_id = ${group.id} AND user_id = ${userId}
    `;

    if (existingMembership.length > 0) {
      return Response.json({ error: 'You are already a member of this group' }, { status: 400 });
    }

    // Add user to group
    await sql`
      INSERT INTO group_members (group_id, user_id, is_admin)
      VALUES (${group.id}, ${userId}, false)
    `;

    return Response.json({ 
      message: 'Successfully joined group',
      group: {
        id: group.id,
        name: group.name,
        description: group.description
      }
    });
  } catch (error) {
    console.error('Error joining group:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}