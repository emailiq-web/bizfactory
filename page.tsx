import { createClient } from './utils/supabase/server'

export default async function Page() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <main>
      <h1>{user ? `Connecté : ${user.email ?? 'utilisateur'}` : 'Non connecté'}</h1>
    </main>
  )
}
