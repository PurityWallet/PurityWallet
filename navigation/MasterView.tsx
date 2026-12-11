import React from 'react';
import DevMenu from '../components/DevMenu';
import PwcPromptHost from '../components/PwcPromptHost';
import MainRoot from './index';

const MasterView = () => {
  return (
    <>
      <MainRoot />
      <PwcPromptHost />
      {__DEV__ && <DevMenu />}
    </>
  );
};

export default MasterView;
