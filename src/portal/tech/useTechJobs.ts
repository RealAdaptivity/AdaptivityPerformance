import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../services/supabaseClient';
import {
  claimBookingRow,
  fetchDispatchBookings,
  releaseJob,
  subscribeDispatchBookings,
  updateBookingRow,
  type DispatchBooking,
} from '../../services/techDispatch';
import { syncSquareBookings } from '../../services/squareBookingSync';

/** Everything the tech screens read and do, in one place so each screen stays layout. */
export function useTechJobs() {
  const [jobs, setJobs] = useState<DispatchBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const rows = await fetchDispatchBookings();
      setJobs(rows.filter((j) => j.status !== 'CANCELED'));
    } catch (e) {
      setNotice({ tone: 'warn', text: e instanceof Error ? e.message : 'Could not load jobs' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setMe(data.session?.user?.id ?? null));
    void load();
    /* Pull any new Square Appointments bookings in, then show them. Jobs also
       arrive by the Square webhook and the realtime subscription below. */
    void syncSquareBookings()
      .then((r) => {
        if (r.ok && !r.cached && (r.result?.created || r.result?.updated || r.result?.canceled)) void load();
      })
      .catch(() => undefined);
    const ch = subscribeDispatchBookings(() => void load());
    return () => {
      void ch.unsubscribe();
    };
  }, [load]);

  /** Returns true when the claim went through. */
  const claim = async (job: DispatchBooking): Promise<boolean> => {
    let uid = me;
    if (!uid) {
      const { data } = await supabase.auth.getSession();
      uid = data.session?.user?.id ?? null;
      setMe(uid);
    }
    if (!uid) {
      setNotice({ tone: 'warn', text: 'Sign in again to claim this job.' });
      return false;
    }
    setBusyJobId(job.id);
    setNotice(null);
    try {
      await claimBookingRow(job.referenceCode, uid);
      await load();
      return true;
    } catch (e) {
      setNotice({ tone: 'warn', text: e instanceof Error ? e.message : 'Could not claim this job' });
      return false;
    } finally {
      setBusyJobId(null);
    }
  };

  const markArrived = async (job: DispatchBooking) => {
    setBusyJobId(job.id);
    try {
      await updateBookingRow(job.referenceCode, { status: 'ON_SITE', distance_miles: 0, eta_minutes: 0 });
      await load();
    } catch (e) {
      setNotice({ tone: 'warn', text: e instanceof Error ? e.message : 'Could not update the job' });
    } finally {
      setBusyJobId(null);
    }
  };

  /** A booked visit the tech is heading out to now. Returns true when saved. */
  const start = async (job: DispatchBooking): Promise<boolean> => {
    setBusyJobId(job.id);
    setNotice(null);
    try {
      await updateBookingRow(job.referenceCode, { status: 'EN_ROUTE', eta_minutes: 20 });
      await load();
      return true;
    } catch (e) {
      setNotice({ tone: 'warn', text: e instanceof Error ? e.message : 'Could not start the job' });
      return false;
    } finally {
      setBusyJobId(null);
    }
  };

  const release = async (job: DispatchBooking): Promise<boolean> => {
    setBusyJobId(job.id);
    try {
      await releaseJob(job.referenceCode);
      await load();
      setNotice({ tone: 'ok', text: 'Job released back to the open list.' });
      return true;
    } catch (e) {
      setNotice({ tone: 'warn', text: e instanceof Error ? e.message : 'Could not release the job' });
      return false;
    } finally {
      setBusyJobId(null);
    }
  };

  return {
    jobs,
    loading,
    refreshing,
    me,
    busyJobId,
    notice,
    setNotice,
    load,
    claim,
    markArrived,
    start,
    release,
  };
}

export type TechJobsApi = ReturnType<typeof useTechJobs>;
