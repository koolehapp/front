import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { backendApi } from '../../services/backendApi';
import { useRemote } from '../../hooks/useRemote';
import { errorMessage } from '../../utils/errors';
import DecksPage from '../DecksPage/DecksPage';
import InviteLinks from '../../components/InviteLinks/InviteLinks';
import Button from '../../components/Button/Button';
import Loader from '../../components/Loader/Loader';
export default function ClassPage() {
  const { id } = useParams();
  const load = useCallback(() => backendApi.groups.retrieve(id), [id]);
  const { data: group, loading, error, refresh } = useRemote(load);
  if (loading) return <Loader />;
  if (error) return <div role="alert">{errorMessage(error)}<Button onClick={refresh}>تلاش دوباره</Button></div>;
  return <div><h2>{group.name}</h2><p className="plain-text">{group.description}</p>
    {group.is_member ? <><DecksPage fixedGroup={group} /><InviteLinks group={group} /></> : <p>برای دسترسی به محتوای کلاس ابتدا عضو شوید.</p>}
  </div>;
}
