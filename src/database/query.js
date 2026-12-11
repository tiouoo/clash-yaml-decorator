export async function first(db, sql, args = []) {
  return (await db.execute({ sql, args })).rows[0];
}
