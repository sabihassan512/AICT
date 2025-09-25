import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Get user's groups
    const groups = await sql`
      SELECT 
        g.id, g.name, g.description, g.invite_code, g.created_by, g.created_at,
        gm.is_admin,
        u.name as creator_name,
        COUNT(gm2.id) as member_count
      FROM groups g
      JOIN group_members gm ON g.id = gm.group_id
      JOIN users u ON g.created_by = u.id
      LEFT JOIN group_members gm2 ON g.id = gm2.group_id
      WHERE gm.user_id = ${userId}
      GROUP BY g.id, g.name, g.description, g.invite_code, g.created_by, g.created_at, gm.is_admin, u.name
      ORDER BY g.created_at DESC
    `;

    return Response.json(groups);
  } catch (error) {
    console.error('Error fetching groups:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, description } = body;

    if (!name) {
      return Response.json({ error: 'Group name is required' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Create group and add creator as admin member
    const [group, membership] = await sql.transaction([
      sql`
        INSERT INTO groups (name, description, created_by)
        VALUES (${name}, ${description || ''}, ${userId})
        RETURNING id, name, description, invite_code, created_by, created_at
      `,
      sql`
        INSERT INTO group_members (group_id, user_id, is_admin)
        VALUES ((SELECT id FROM groups WHERE created_by = ${userId} ORDER BY created_at DESC LIMIT 1), ${userId}, true)
        RETURNING id
      `
    ]);

    return Response.json(group[0]);
  } catch (error) {
    console.error('Error creating group:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}