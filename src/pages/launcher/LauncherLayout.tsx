import { useEffect } from "react"
import { Outlet } from "react-router-dom"
import { TitleBar } from "../../components/launcher/TitleBar"
import { Sidebar } from "../../components/launcher/Sidebar"
import { useLauncherStore } from "../../lib/launcher/store"
import { useCurrentUser } from "../../lib/queries"

export default function LauncherLayout() {
  const { data: user } = useCurrentUser()
  const setCurrentUserPlan = useLauncherStore((s) => s.setCurrentUserPlan)

  useEffect(() => {
    const plan = user?.subscription?.plan || user?.role === "admin" ? "enterprise" : "free"
    setCurrentUserPlan(plan)
  }, [user, setCurrentUserPlan])

  return (
    <div className="h-screen w-screen bg-[#080808] text-white flex flex-col overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
