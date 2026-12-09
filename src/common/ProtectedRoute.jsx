import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { AUTHENTICATION } from "../consts";
import { autosubmitApiV4 } from "../services/autosubmitApiV4";
import { authActions } from "../store/authSlice";

/**
 * Guards protected routes when authentication is enabled so protected
 * content is not rendered before authentication status is resolved.
 */
const ProtectedRoute = ({ children }) => {
  const authState = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem("token");

  const shouldVerifyToken = AUTHENTICATION && Boolean(token);

  const { data, isError, isFetching, isSuccess } =
    autosubmitApiV4.endpoints.verifyToken.useQuery(undefined, {
      skip: !shouldVerifyToken,
    });

  useEffect(() => {
    if (!AUTHENTICATION) return;

    if (!token) {
      dispatch(authActions.logout());
      localStorage.setItem(
        "autosubmit/api/redirect-path",
        location.pathname + location.search
      );
      navigate("/login", { replace: true });
      return;
    }

    if (!isFetching) {
      if (isError || (isSuccess && data?.authenticated === false)) {
        dispatch(authActions.logout());
        localStorage.removeItem("token");
        localStorage.setItem(
          "autosubmit/api/redirect-path",
          location.pathname + location.search
        );
        navigate("/login", { replace: true });
      } else if (isSuccess && data) {
        if (
          !authState.isInitialized ||
          authState.token !== token ||
          authState.user_id !== data.user
        ) {
          dispatch(
            authActions.login({
              token: token,
              user_id: data.user,
            })
          );
        }
      }
    }
  }, [
    token,
    isFetching,
    isError,
    isSuccess,
    data,
    authState.isInitialized,
    authState.token,
    authState.user_id,
    dispatch,
    navigate,
    location.pathname,
    location.search,
  ]);

  if (!AUTHENTICATION) {
    return children;
  }

  const isAuthenticated =
    Boolean(token) &&
    authState.isInitialized &&
    authState.token === token &&
    !isError &&
    data?.authenticated !== false;

  if (!isAuthenticated) {
    return (
      <div className="w-screen h-screen flex items-center justify-center">
        <div className="spinner-border" role="status"></div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
