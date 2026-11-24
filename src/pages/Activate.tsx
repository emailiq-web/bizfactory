import { useState } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Key, Check, Loader2, ArrowRight } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { GradientText } from "../components/GradientText";
import { GlassCard } from "../components/GlassCard";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

export default function Activate() {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleActivate = async () => {
    if (!user) {
      navigate("/pricing");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { error } = await supabase
        .from("license_keys")
        .update({ status: "active", activated_at: new Date().toISOString(), activated_by: user.id })
        .eq("key", key);
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => navigate("/dashboard"), 1500);
    } catch (e) {
      setError(typeof e === "string" ? e : "Activation failed. Check your key.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-20 px-4 flex items-center justify-center min-h-screen">
              <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <GlassCard className="text-center">
            {success ? (
        <m.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <div className="w-16 h-16 mx-auto mb-4 gradient-primary rounded-full flex items-center justify-center">
                  <Check className="w-8 h-8 text-foreground" />
                </div>
                <h2 className="font-grotesk text-2xl font-bold mb-2">License Activated!</h2>
                <p className="text-foreground/60 mb-4">Redirecting to your dashboard...</p>
              </m.div>
            ) : (
              <>
                <div className="w-12 h-12 mx-auto mb-4 gradient-primary rounded-xl flex items-center justify-center">
                  <Key className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="font-grotesk text-2xl font-bold mb-2">
                  Activate Your <GradientText>License</GradientText>
                </h2>
                <p className="text-foreground/50 text-sm mb-6">
                  Enter the license key you received via email to activate your account.
                </p>
                <div className="space-y-4">
                  <Input
                    placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                    value={key}
                    onChange={(e) => setKey(e.target.value.toUpperCase())}
                    className="text-center font-mono"
                  />
                  {error && <p className="text-sm text-red-400">{error}</p>}
                  <Button
                    size="lg"
                    className="w-full gap-2"
                    onClick={handleActivate}
                    disabled={loading || key.length < 10}
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        Activate <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </GlassCard>
        </m.div>
      </div>
      <Footer />
    </div>
  );
}
