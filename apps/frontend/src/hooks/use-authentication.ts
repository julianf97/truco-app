import { IS_AUTH0 } from '../constants/auth-provider.js';
import useLegacyAuthentication from './use-legacy-authentication.js';
import useAuth0Authentication from './use-auth0-authentication.js';

const useAuthentication = IS_AUTH0 ? useAuth0Authentication : useLegacyAuthentication;
export default useAuthentication;
