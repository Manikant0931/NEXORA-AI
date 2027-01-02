
import Button from './ui/Button';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, CreditCard, Zap, Cpu } from 'lucide-react';
import { useAuth, useClerk } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';

const Plan = () => {
  const navigate = useNavigate();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [activePlan, setActivePlan] = useState(null);
  const plans = [
    {
      name: 'Starter',
      id: 'starter',
      price: 0,
      description: 'Perfect for exploring neural system design.',
      features: [
        '10 free system generations / day',
        'Standard response speed',
        'Basic AI template suite',
        'Community forum access'
      ],
      buttonText: 'Start free',
      gradient: 'from-slate-400 to-slate-600',
      glowColor: 'shadow-slate-500/10 border-slate-500/10 hover:border-slate-500/30'
    },
    {
      name: 'Professional',
      id: 'professional',
      price: 1699,
      description: 'For power developers needing robust automation.',
      features: [
        '500 system generations / mo',
        'Accelerated neural queue',
        'Advanced AI tools access',
        'Standard resume parsing',
        'Email & chat support'
      ],
      buttonText: 'Upgrade to Pro',
      signedOutButtonText: 'Sign in for Pro',
      gradient: 'from-slate-500 to-slate-700',
      glowColor: 'shadow-slate-500/10 border-slate-500/10 hover:border-slate-500/30'
    },
    {
      name: 'Executive Premium',
      id: 'executive',
      price: 2999,
      description: 'Unlimited neural power for elite builders.',
      features: [
        'Unlimited system generations',
        'Priority neural queue & instant execution',
        'Advanced ATS reviewer + live prompts',
        'DALL-E 3 visual synthesis suite',
        'Dedicated 24/7 technical lead support',
        'Full API developer access'
      ],
      buttonText: 'Get Executive Premium',
      signedOutButtonText: 'Sign in for Executive',
      popular: true,
      gradient: 'from-slate-600 via-slate-800 to-zinc-950',
      glowColor: 'shadow-slate-500/15 border-slate-500/20 hover:border-slate-500/40 hover:shadow-slate-500/20'
    }
  ];

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setActivePlan(null);
      return;
    }

    let cancelled = false;
    const loadStatus = async () => {
      try {
        const token = await getToken();
        const { data } = await api.get('/api/payments/status', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!cancelled && data.success) setActivePlan(data);
      } catch (error) {
        logApiFailure('Payment plan status request failed:', error);
        if (!cancelled) setActivePlan(null);
      }
    };

    loadStatus();
    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn]);

  const loadRazorpayCheckout = () => new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Razorpay Checkout.'));
    document.body.appendChild(script);
  });

  const handleCheckout = async (plan) => {
    if (plan.id === 'starter') {
      navigate('/sign-up');
      return;
    }

    if (!isSignedIn) {
      openSignIn({ signUpUrl: '/sign-up' });
      return;
    }
    if (checkoutPending) return;

    setCheckoutPending(true);
    try {
      await loadRazorpayCheckout();
      const token = await getToken();
      const { data } = await api.post(
        '/api/payments/orders',
        { planId: plan.id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const checkout = new window.Razorpay({
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        name: 'Nexora AI',
        description: `${plan.name} plan - one month`,
        order_id: data.order.id,
        theme: { color: '#334155' },
        handler: async (paymentResponse) => {
          try {
            const verifyToken = await getToken();
            const { data: verification } = await api.post(
              '/api/payments/verify',
              paymentResponse,
              { headers: { Authorization: `Bearer ${verifyToken}` } }
            );
            setActivePlan({
              planId: verification.access.planId,
              planName: verification.access.planName,
              paidUntil: verification.access.paidUntil,
              isPaid: true
            });
            toast.success('Payment verified. Your plan is active for one month.');
          } catch (error) {
            toast.error(error.response?.data?.message || 'Payment received, but verification is still pending. Please refresh shortly.');
          } finally {
            setCheckoutPending(false);
          }
        },
        modal: {
          ondismiss: () => setCheckoutPending(false)
        }
      });

      checkout.on('payment.failed', (event) => {
        toast.error(event.error?.description || 'Payment was not completed.');
        setCheckoutPending(false);
      });
      checkout.open();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not start checkout.');
      setCheckoutPending(false);
    }
  };

  return (
    <section id="pricing-plans" className="relative w-full overflow-hidden bg-[var(--background)] py-14 font-outfit text-gray-300 lg:py-16">
      
      {/* 🌌 Cyber Grid & Blur Backdrop Orbs */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#303436_1px,transparent_1px),linear-gradient(to_bottom,#303436_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_80%,transparent_100%)] pointer-events-none -z-10"></div>
      
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-white/[0.025] rounded-full blur-[120px] pointer-events-none -z-10"></div>
      <div className="absolute bottom-1/4 left-1/4 w-[350px] h-[350px] bg-white/[0.015] rounded-full blur-[100px] pointer-events-none -z-10"></div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        
        {/* Section Title */}
        <div className="mx-auto mb-8 max-w-3xl space-y-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
            Pricing Plans
          </motion.div>
          
          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-3xl font-black tracking-tight text-white leading-tight sm:text-4xl"
          >
            Empower Your Codeflow. <br />
            <span className="text-slate-300">
              Choose the Perfect Fit.
            </span>
          </motion.h2>
          
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-sm sm:text-base text-slate-400 font-light max-w-xl mx-auto"
          >
            Start free, or unlock one month of expanded capacity—no automatic renewals.
          </motion.p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.15 }}
              whileHover={{ y: -4, scale: 1.035, transition: { duration: 0.18 } }}
              className="relative flex flex-col"
            >
              {/* Subtle depth behind the recommended plan */}
              {plan.popular && (
                <div className="absolute inset-0 -m-[1px] rounded-2xl bg-gradient-to-r from-slate-500 via-slate-700 to-zinc-900 opacity-20 blur-sm pointer-events-none"></div>
              )}

              {/* Card Container */}
              <div className={`flex flex-col h-full rounded-2xl border bg-neutral-950/40 backdrop-blur-md p-8 relative overflow-hidden transition-all duration-300 shadow-xl ${plan.glowColor}`}>
                
                {/* Plan accent line */}
                <div className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${plan.gradient}`}></div>

                {/* Popular Badge */}
                {plan.popular && (
                  <div className="absolute top-5 right-5 flex items-center gap-1.5 rounded-full border border-slate-400/30 bg-gradient-to-b from-slate-700 to-slate-900 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-slate-900/20">
                    <Zap className="w-3 h-3 text-white fill-white" />
                    Most Popular
                  </div>
                )}

                {/* Card Title & Cost */}
                <div className="space-y-4 mb-6">
                  <h3 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                    {plan.popular ? <Cpu className="w-5 h-5 text-slate-400" /> : null}
                    {plan.name}
                  </h3>
                  <p className="text-xs text-slate-400 font-light leading-relaxed">{plan.description}</p>
                  
                  <div className="pt-2 flex items-baseline gap-1">
                    <span className="text-4xl sm:text-5xl font-black text-white">₹</span>
                    <span className="text-5xl sm:text-6xl font-black text-white tracking-tight">{plan.price}</span>
                    <span className="text-sm font-light text-slate-500">
                      {plan.id === 'starter' ? '/ month' : '/ month, one-time'}
                    </span>
                  </div>
                </div>
                {activePlan?.planId === plan.id && activePlan?.isPaid && (
                  <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    Active until {new Date(activePlan.paidUntil).toLocaleDateString('en-IN')}
                  </p>
                )}

                {/* Divider */}
                <div className="h-[1px] w-full bg-white/5 my-4"></div>

                {/* Features List */}
                <ul className="space-y-3.5 flex-1 mb-8">
                  {plan.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 font-light">
                      <div className={`p-0.5 rounded-full bg-gradient-to-tr ${plan.gradient} mt-0.5`}>
                        <div className="rounded-full bg-neutral-950 p-[1px]">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      </div>
                      <span className="leading-snug">{feature}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA Checkout Button */}
                <Button
                  variant={plan.popular ? 'primary' : 'secondary'}
                  onClick={() => handleCheckout(plan)}
                  disabled={checkoutPending || (isSignedIn && plan.id === 'starter')}
                  className={`w-full rounded-xl px-4 py-3.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${plan.popular ? 'site-primary-button' : ''}`}
                >
                  {checkoutPending
                    ? 'Opening secure checkout…'
                    : isSignedIn && plan.id === 'starter'
                      ? 'Included'
                      : !isSignedIn && plan.id !== 'starter'
                        ? (plan.signedOutButtonText || 'Sign in to upgrade')
                        : plan.buttonText}
                </Button>

              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default Plan;

