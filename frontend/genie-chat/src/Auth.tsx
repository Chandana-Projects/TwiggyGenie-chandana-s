
import { useState } from "react";
import { login, signup, type UserProfile } from "./services/api";
import "./Auth.css";

type AuthProps = {
  onAuthenticated: (user: UserProfile) => void;
};

export default function Auth({ onAuthenticated }: AuthProps) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      let user: UserProfile;

      if (isSignup) {
        user = await signup({
          name,
          email,
          password,
          city,
          diet,
          allergens: [],
          budget: 500,
        });
      } else {
        user = await login(email, password);
      }

      onAuthenticated(user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="auth-visual-overlay">
          <div className="auth-brand">
            <span className="auth-brand-icon">🌿</span>
            <span>Twiggy<span className="brand-orange">Genie</span></span>
          </div>

          <div className="auth-hero-copy">
            <span className="auth-eyebrow">YOUR FOOD, YOUR WAY</span>
            <h2>Good food.<br />Good mood.<br /><span>Every day.</span></h2>
            <p>
              Discover delicious meals, explore local restaurants
              and let your AI food companion find your next favourite bite.
            </p>
          </div>

          <div className="auth-visual-footer">
            <span>🍛 Made for food lovers</span>
            <span>✨ Powered by Genie AI</span>
          </div>
        </div>
      </section>

      <section className="auth-form-section">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            🌿 Twiggy<span>Genie</span>
          </div>

          <div className="auth-welcome-label">
            {isSignup ? "JOIN THE FOOD JOURNEY" : "WELCOME TO TWIGGY GENIE"}
          </div>

          <h1>
            {isSignup ? "Create your account" : "Welcome back!"}
          </h1>

          <p className="auth-description">
            {isSignup
              ? "Your next favourite meal is just around the corner."
              : "Sign in and discover something delicious today."}
          </p>

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <>
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </>
            )}

            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              minLength={8}
              required
            />

            {isSignup && (
              <>
                <label htmlFor="auth-city">Your city</label>
                <input
                  id="auth-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Your city"
                  required
                />

                <label htmlFor="auth-diet">Food preference</label>
                <select
                  id="auth-diet"
                  value={diet}
                  onChange={(e) => setDiet(e.target.value)}
                >
                  <option value="veg">Vegetarian</option>
                  <option value="nonveg">Non-vegetarian</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                </select>
              </>
            )}

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create Account →"
                  : "Sign In →"}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup
              ? "Already have an account?"
              : "New to Twiggy Genie?"}
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setError("");
              }}
            >
              {isSignup ? " Log in" : " Create account"}
            </button>
          </p>

          <div className="auth-trust">
            <span>🔒 Secure login</span>
            <span>🍽️ Personalised food discovery</span>
          </div>
        </div>
      </section>
    </main>
  );
}
